import { asc, eq, notInArray } from 'drizzle-orm';

import type { Strategy } from '../../../shared/api';
import { coingeckoRwaMarkets, coingeckoSolanaTokens } from '../coingecko';
import { db } from '../db';
import { strategies, strategyMetrics } from '../db/schema';
import { kaminoMarketReserves, kaminoVault } from '../kamino';
import { CATALOG, type CatalogEntry } from './catalog';
import { eligibleMintsByRwa } from './tokens';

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
 * About 8 requests: 2 to CoinGecko (all assets at once), 1 per Kamino vault and 1 per Kamino market.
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

  // Stocks, ETFs and gold: price and 1-year change of the asset (CoinGecko RWA data, across issuers); pool
  // size and volume added up over the tokens we buy.
  const assets = of('rwa');
  await attempt('coingecko', async () => {
    const mints = await eligibleMintsByRwa();
    const all = [...mints.values()].flat();
    const [markets, onchain] = await Promise.all([
      coingeckoRwaMarkets(assets.map((a) => a.data.rwaId)),
      all.length ? coingeckoSolanaTokens(all) : Promise.resolve(new Map<string, { poolUsd: number | null; volume24hUsd: number | null }>()),
    ]);
    for (const a of assets) {
      const m = markets.get(a.data.rwaId);
      if (!m) {
        failures.push(`coingecko: no data for ${a.id}`);
        continue;
      }
      const parts = (mints.get(a.data.rwaId) ?? []).flatMap((mint) => onchain.get(mint) ?? []);
      const sum = (k: 'poolUsd' | 'volume24hUsd') => (parts.some((p) => p[k] != null) ? parts.reduce((x, p) => x + (p[k] ?? 0), 0) : null);
      await save(a.id, { ...m, poolUsd: sum('poolUsd'), volume24hUsd: sum('volume24hUsd') });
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
