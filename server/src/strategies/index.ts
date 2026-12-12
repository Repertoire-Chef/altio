import { asc, eq, notInArray } from 'drizzle-orm';

import type { Strategy } from '../../../shared/api';
import { coingeckoMarkets, coingeckoSolanaTokens } from '../coingecko';
import { db } from '../db';
import { strategies, strategyMetrics } from '../db/schema';
import { kaminoMarketReserves, kaminoVault } from '../kamino';
import { CATALOG, type CatalogEntry } from './catalog';

type MetricsPatch = Partial<Omit<typeof strategyMetrics.$inferInsert, 'strategyId' | 'asOf'>>;

/** Writes the catalogue into `strategies`. Entries no longer in it are marked inactive. */
export async function syncCatalog() {
  const now = new Date();
  await db.transaction(async (tx) => {
    for (const [sort, e] of CATALOG.entries()) {
      const row = {
        id: e.id,
        group: e.group,
        kind: e.kind,
        name: e.name,
        source: e.source,
        byline: e.byline ?? e.source,
        backedBy: e.backedBy,
        risk: e.risk,
        mono: e.mono,
        note: e.note ?? null,
        data: e.data,
        sort,
        active: true,
        updatedAt: now,
      };
      await tx.insert(strategies).values(row).onConflictDoUpdate({ target: strategies.id, set: row });
    }
    await tx
      .update(strategies)
      .set({ active: false, updatedAt: now })
      .where(notInArray(strategies.id, CATALOG.map((e) => e.id)));
  });
}

async function save(strategyId: string, patch: MetricsPatch) {
  const values = { ...patch, asOf: new Date() };
  await db
    .insert(strategyMetrics)
    .values({ strategyId, ...values })
    .onConflictDoUpdate({ target: strategyMetrics.strategyId, set: values });
}

const of = <T extends CatalogEntry['data']['type']>(type: T) =>
  CATALOG.flatMap((e) => (e.data.type === type ? [{ id: e.id, data: e.data as Extract<CatalogEntry['data'], { type: T }> }] : []));

/**
 * Fetches every strategy's live figures and saves them. Each source is fetched on its own, so one failing
 * keeps the others fresh; a strategy whose source failed keeps its last figures (and their `asOf`).
 * About 8 requests: 2 to CoinGecko (all tokens at once), 1 per Kamino vault and 1 per Kamino market.
 */
export async function refreshMetrics() {
  const failures: string[] = [];
  const attempt = async (what: string, fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      failures.push(`${what}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const tokens = of('coingecko');
  const baskets = of('bullion');
  const basketTokens = baskets.flatMap((b) => b.data.tokens);
  await attempt('coingecko', async () => {
    const [markets, onchain] = await Promise.all([
      coingeckoMarkets([...tokens.map((t) => t.data.coingeckoId), ...basketTokens.map((t) => t.coingeckoId)]),
      coingeckoSolanaTokens([...tokens.map((t) => t.data.mint), ...basketTokens.map((t) => t.mint)]),
    ]);
    for (const t of tokens) {
      const m = markets.get(t.data.coingeckoId);
      const o = onchain.get(t.data.mint);
      if (!m && !o) {
        failures.push(`coingecko: no data for ${t.id}`);
        continue;
      }
      await save(t.id, { ...m, ...o });
    }
    // A basket shows one price per ounce (weighted by each token's Solana pool), the first token's 1-year
    // return, and the pools and volume added up.
    for (const b of baskets) {
      const parts = b.data.tokens.map((t) => ({ ...markets.get(t.coingeckoId), ...onchain.get(t.mint) }));
      const priced = parts.filter((p) => p.priceUsd != null);
      if (!priced.length) {
        failures.push(`coingecko: no data for ${b.id}`);
        continue;
      }
      const weight = (p: (typeof parts)[number]) => p.poolUsd ?? 0;
      const total = priced.reduce((a, p) => a + weight(p), 0);
      const sum = (k: 'poolUsd' | 'volume24hUsd') =>
        parts.some((p) => p[k] != null) ? parts.reduce((a, p) => a + (p[k] ?? 0), 0) : null;
      await save(b.id, {
        priceUsd:
          total > 0
            ? priced.reduce((a, p) => a + p.priceUsd! * weight(p), 0) / total
            : priced.reduce((a, p) => a + p.priceUsd!, 0) / priced.length,
        change1yPct: parts.find((p) => p.change1yPct != null)?.change1yPct ?? null,
        poolUsd: sum('poolUsd'),
        volume24hUsd: sum('volume24hUsd'),
      });
    }
  });

  await Promise.all(
    of('kaminoVault').map((v) => attempt(`kamino vault ${v.id}`, async () => save(v.id, await kaminoVault(v.data.vault)))),
  );

  const pools = of('kaminoReserve');
  const markets = [...new Set(pools.map((p) => p.data.market))];
  await Promise.all(
    markets.map((market) =>
      attempt(`kamino market ${market}`, async () => {
        const reserves = await kaminoMarketReserves(market);
        for (const p of pools.filter((x) => x.data.market === market)) {
          const r = reserves.get(p.data.reserve);
          if (r) await save(p.id, r);
          else failures.push(`kamino: reserve missing for ${p.id}`);
        }
      }),
    ),
  );

  for (const f of of('fixed')) await save(f.id, { apyPct: f.data.apyPct });

  if (failures.length) console.warn(`[strategies] refresh had ${failures.length} problem(s):\n  ${failures.join('\n  ')}`);
  return failures;
}

const REFRESH_MS = 5 * 60_000;

/** Refreshes now, then every 5 minutes. Runs in the server process (one instance for now). */
export function startMetricsRefresh() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await refreshMetrics();
    } catch (err) {
      console.error('[strategies] refresh failed', err);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, REFRESH_MS);
}

/** Active strategies in display order, with their latest figures. */
export async function listStrategies(): Promise<Strategy[]> {
  const rows = await db
    .select()
    .from(strategies)
    .leftJoin(strategyMetrics, eq(strategyMetrics.strategyId, strategies.id))
    .where(eq(strategies.active, true))
    .orderBy(asc(strategies.sort));
  return rows.map(({ strategies: s, strategy_metrics: m }) => ({
    id: s.id,
    group: s.group,
    kind: s.kind,
    name: s.name,
    source: s.source,
    byline: s.byline,
    backedBy: s.backedBy,
    risk: s.risk,
    mono: s.mono,
    note: s.note,
    verified: s.data.type !== 'fixed',
    metrics: m
      ? {
          priceUsd: m.priceUsd,
          change1yPct: m.change1yPct,
          poolUsd: m.poolUsd,
          volume24hUsd: m.volume24hUsd,
          apyPct: m.apyPct,
          apy30dPct: m.apy30dPct,
          tvlUsd: m.tvlUsd,
          lentPct: m.lentPct,
          freeUsd: m.freeUsd,
          asOf: m.asOf.toISOString(),
        }
      : null,
  }));
}
