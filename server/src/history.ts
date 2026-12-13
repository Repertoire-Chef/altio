import { and, asc, eq, inArray } from 'drizzle-orm';

import type { FundHistoryResponse, FundHistoryRow } from '../../shared/api';
import { unitsToUsd } from './balance';
import { coingeckoRwaChart } from './coingecko';
import { db } from './db';
import { investments, planEvents, planPayments, plans, rwaTokens, saleLegs, sales, strategyMetrics } from './db/schema';
import { nyToday } from './plans';
import { USDC_DECIMALS } from './solana';
import { CATALOG } from './strategies/catalog';

/** Points sent to the app for the value chart (the line is ~300px wide). */
const MAX_POINTS = 240;
const CHART_TTL_MS = 10 * 60_000;
/** CoinGecko's ranges: up to 90 days come hourly, longer ones daily. */
const DAY_BUCKETS = [2, 7, 30, 90, 365];

const chartCache = new Map<string, { at: number; prices: [number, number][] }>();

async function prices(rwaId: string, days: number): Promise<[number, number][]> {
  const bucket = DAY_BUCKETS.find((b) => b >= days) ?? 'max';
  const key = `${rwaId}:${bucket}`;
  const hit = chartCache.get(key);
  if (hit && Date.now() - hit.at < CHART_TTL_MS) return hit.prices;
  const fresh = await coingeckoRwaChart(rwaId, bucket);
  chartCache.set(key, { at: Date.now(), prices: fresh });
  return fresh;
}

/**
 * One fund's history for its page (DESIGN.md §6.7): the activity list (buys, missed payments with their reason,
 * plan paused / resumed / stopped) and the value of what the user held over time, from their first buy to now.
 * Value at a moment = every buy confirmed by then (tokens × multiplier) × the asset's price then. Never per issuer.
 */
export async function fundHistory(userId: string, strategyId: string): Promise<FundHistoryResponse> {
  const entry = CATALOG.find((e) => e.id === strategyId);
  const myPlans = await db
    .select()
    .from(plans)
    .where(and(eq(plans.userId, userId), eq(plans.strategyId, strategyId)));
  const planIds = myPlans.map((p) => p.id);

  // Sales that landed: their swaps, for the list (one row per sale) and the value line.
  const sold = await db
    .select({
      saleId: sales.id,
      at: sales.createdAt,
      received: sales.receivedUnits,
      inUnits: saleLegs.inUnits,
      decimals: rwaTokens.decimals,
      multiplier: rwaTokens.multiplier,
    })
    .from(saleLegs)
    .innerJoin(sales, eq(sales.id, saleLegs.saleId))
    .leftJoin(rwaTokens, eq(rwaTokens.id, saleLegs.tokenId))
    .where(and(eq(sales.userId, userId), eq(sales.strategyId, strategyId), eq(saleLegs.status, 'confirmed')));

  const [buys, missed, events, [metrics]] = await Promise.all([
    db
      .select({
        id: investments.id,
        at: investments.createdAt,
        amountUnits: investments.amountUnits,
        received: investments.receivedUnits,
        decimals: investments.outputDecimals,
        multiplier: rwaTokens.multiplier,
        every: plans.every,
      })
      .from(investments)
      .leftJoin(rwaTokens, eq(rwaTokens.id, investments.tokenId))
      .leftJoin(planPayments, eq(planPayments.id, investments.planPaymentId))
      .leftJoin(plans, eq(plans.id, planPayments.planId))
      .where(and(eq(investments.userId, userId), eq(investments.strategyId, strategyId), eq(investments.status, 'confirmed')))
      .orderBy(asc(investments.createdAt)),
    planIds.length
      ? db
          .select({ id: planPayments.id, dueOn: planPayments.dueOn, reason: planPayments.missReason, dueUnits: planPayments.amountUnits, amountUnits: plans.amountUnits })
          .from(planPayments)
          .innerJoin(plans, eq(plans.id, planPayments.planId))
          .where(and(inArray(planPayments.planId, planIds), eq(planPayments.status, 'missed')))
      : [],
    planIds.length ? db.select().from(planEvents).where(inArray(planEvents.planId, planIds)) : [],
    db.select({ price: strategyMetrics.priceUsd }).from(strategyMetrics).where(eq(strategyMetrics.strategyId, strategyId)),
  ]);

  const usd = (u: bigint) => unitsToUsd(u, USDC_DECIMALS);
  const rows: (FundHistoryRow & { sort: string })[] = [
    ...buys.map((b) => ({
      id: b.id,
      kind: b.every ? ('plan' as const) : ('once' as const),
      on: nyToday(b.at),
      amountUsd: usd(b.amountUnits),
      every: b.every ?? undefined,
      sort: b.at.toISOString(),
    })),
    ...[...new Map(sold.map((s) => [s.saleId, s])).values()].map((s) => ({
      id: s.saleId,
      kind: 'sold' as const,
      on: nyToday(s.at),
      amountUsd: usd(s.received ?? 0n),
      sort: s.at.toISOString(),
    })),
    // A payment that fell while the plan was paused or stopped wasn't due: it's not shown as missed.
    ...missed
      .filter((m) => m.reason !== 'paused' && m.reason !== 'stopped')
      .map((m) => ({
        id: m.id,
        kind: 'missed' as const,
        on: m.dueOn,
        amountUsd: usd(m.dueUnits ?? m.amountUnits),
        reason: (m.reason ?? 'failed') as FundHistoryRow['reason'],
        sort: `${m.dueOn}T23:59:59`,
      })),
    ...events
      .filter((e) => e.kind !== 'started')
      .map((e) => ({ id: e.id, kind: e.kind as 'paused' | 'resumed' | 'stopped', on: nyToday(e.at), sort: e.at.toISOString() })),
  ];
  rows.sort((a, b) => b.sort.localeCompare(a.sort));

  // Value over time, from CoinGecko's price history of the asset.
  let series: FundHistoryResponse['series'] = [];
  const held = buys.filter((b) => b.received != null && b.decimals != null);
  if (held.length && entry?.data.type === 'rwa') {
    const first = held[0]!.at.getTime();
    const days = Math.ceil((Date.now() - first) / 86_400_000) + 1;
    const units = (t: number) =>
      held.reduce((a, b) => (b.at.getTime() <= t ? a + (Number(b.received) / 10 ** b.decimals!) * (b.multiplier ?? 1) : a), 0) -
      sold.reduce((a, s) => (s.at.getTime() <= t && s.decimals != null ? a + (Number(s.inUnits) / 10 ** s.decimals) * (s.multiplier ?? 1) : a), 0);
    try {
      const pts = (await prices(entry.data.rwaId, days)).filter(([t]) => t >= first);
      if (metrics?.price != null) pts.push([Date.now(), metrics.price]);
      const step = Math.max(1, Math.ceil(pts.length / MAX_POINTS));
      const kept = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
      series = kept.map(([t, p]) => ({ at: new Date(t).toISOString(), valueUsd: (units(t) * p).toFixed(2) }));
    } catch (e) {
      console.error('[history] price history failed', strategyId, e instanceof Error ? e.message : e);
    }
  }

  return { rows: rows.map(({ sort: _sort, ...r }) => r), series };
}
