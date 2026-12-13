import { and, asc, eq, inArray } from 'drizzle-orm';

import type { HoldingResponse } from '../../shared/api';
import { unitsToUsd } from './balance';
import { db } from './db';
import { investments, rwaTokens, saleLegs, sales, strategyMetrics } from './db/schema';
import { nyToday } from './plans';
import { USDC_DECIMALS } from './solana';

/** Tokens of one issuer the user holds in a fund. */
export type Lot = { tokenId: string; mint: string; decimals: number; multiplier: number; units: bigint };

/** One fund the user holds: its tokens, what they're worth now, and what the user put in (after sales). */
export type Position = {
  strategyId: string;
  lots: Lot[];
  price: number | null;
  /** Dollars, from tokens × multiplier × price. */
  value: number;
  /** USDC units: buys minus the cost of what was sold. */
  putInUnits: bigint;
  buys: { id: string; at: Date; amountUnits: bigint; kind: 'sip' | 'once' }[];
};

export const lotValue = (l: Lot, price: number | null) => (price == null ? 0 : (Number(l.units) / 10 ** l.decimals) * l.multiplier * price);

/**
 * What the user holds, per fund, from our records: tokens received by confirmed buys minus tokens sold.
 * `reserveSelling`: also take away sales still on their way (used when planning a new sale, so the same tokens
 * can't be sold twice). Funds with nothing left are left out.
 */
export async function positions(userId: string, opts: { strategyId?: string; reserveSelling?: boolean } = {}): Promise<Position[]> {
  const where = [eq(investments.userId, userId), eq(investments.status, 'confirmed')];
  if (opts.strategyId) where.push(eq(investments.strategyId, opts.strategyId));
  const buys = await db
    .select({
      id: investments.id,
      at: investments.createdAt,
      strategyId: investments.strategyId,
      amountUnits: investments.amountUnits,
      planPaymentId: investments.planPaymentId,
      tokenId: investments.tokenId,
      mint: investments.outputMint,
      decimals: investments.outputDecimals,
      received: investments.receivedUnits,
      multiplier: rwaTokens.multiplier,
      price: strategyMetrics.priceUsd,
    })
    .from(investments)
    .leftJoin(rwaTokens, eq(rwaTokens.id, investments.tokenId))
    .leftJoin(strategyMetrics, eq(strategyMetrics.strategyId, investments.strategyId))
    .where(and(...where))
    .orderBy(asc(investments.createdAt));

  const saleWhere = [eq(sales.userId, userId)];
  if (opts.strategyId) saleWhere.push(eq(sales.strategyId, opts.strategyId));
  const sold = await db
    .select({ strategyId: sales.strategyId, tokenId: saleLegs.tokenId, inUnits: saleLegs.inUnits, costUnits: saleLegs.costUnits, status: saleLegs.status })
    .from(saleLegs)
    .innerJoin(sales, eq(sales.id, saleLegs.saleId))
    .where(and(...saleWhere, inArray(saleLegs.status, opts.reserveSelling ? ['pending', 'sent', 'confirmed'] : ['confirmed'])));

  const byFund = new Map<string, Position>();
  for (const b of buys) {
    let p = byFund.get(b.strategyId);
    if (!p) byFund.set(b.strategyId, (p = { strategyId: b.strategyId, lots: [], price: b.price, value: 0, putInUnits: 0n, buys: [] }));
    p.putInUnits += b.amountUnits;
    p.buys.push({ id: b.id, at: b.at, amountUnits: b.amountUnits, kind: b.planPaymentId ? 'sip' : 'once' });
    if (!b.tokenId || !b.mint || b.decimals == null || b.received == null) continue;
    const lot = p.lots.find((l) => l.tokenId === b.tokenId);
    if (lot) lot.units += b.received;
    else p.lots.push({ tokenId: b.tokenId, mint: b.mint, decimals: b.decimals, multiplier: b.multiplier ?? 1, units: b.received });
  }
  for (const s of sold) {
    const p = byFund.get(s.strategyId);
    if (!p) continue;
    const lot = p.lots.find((l) => l.tokenId === s.tokenId);
    if (lot) lot.units -= s.inUnits;
    // Only a sale that landed lowers what the user put in.
    if (s.status === 'confirmed') p.putInUnits -= s.costUnits;
  }

  const out: Position[] = [];
  for (const p of byFund.values()) {
    p.lots = p.lots.filter((l) => l.units > 0n);
    if (!p.lots.length) continue;
    if (p.putInUnits < 0n) p.putInUnits = 0n;
    p.value = p.lots.reduce((a, l) => a + lotValue(l, p.price), 0);
    out.push(p);
  }
  return out;
}

/**
 * What the user holds in each fund: SIP payments and Invest once together, minus what they sold. What it cost and
 * what it is worth now (tokens × the token's multiplier × the asset's price). One total per fund, never per issuer.
 */
export async function listHoldings(userId: string): Promise<HoldingResponse[]> {
  return (await positions(userId)).map((p) => ({
    strategyId: p.strategyId,
    putInUsd: unitsToUsd(p.putInUnits, USDC_DECIMALS),
    valueUsd: p.value.toFixed(2),
    buys: p.buys
      .map((b) => ({ id: b.id, on: nyToday(b.at), amountUsd: unitsToUsd(b.amountUnits, USDC_DECIMALS), kind: b.kind }))
      .reverse(),
  }));
}
