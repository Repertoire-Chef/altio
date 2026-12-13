import { and, asc, eq } from 'drizzle-orm';

import type { HoldingResponse } from '../../shared/api';
import { unitsToUsd } from './balance';
import { db } from './db';
import { investments, rwaTokens, strategyMetrics } from './db/schema';
import { nyToday } from './plans';
import { USDC_DECIMALS } from './solana';

/**
 * What the user holds in each fund: every confirmed buy (SIP payments and Invest once together), what it cost and
 * what it is worth now (tokens × the token's multiplier × the asset's price). One total per fund, never per issuer.
 */
export async function listHoldings(userId: string): Promise<HoldingResponse[]> {
  const rows = await db
    .select({
      id: investments.id,
      strategyId: investments.strategyId,
      amountUnits: investments.amountUnits,
      planPaymentId: investments.planPaymentId,
      received: investments.receivedUnits,
      decimals: investments.outputDecimals,
      multiplier: rwaTokens.multiplier,
      price: strategyMetrics.priceUsd,
      createdAt: investments.createdAt,
    })
    .from(investments)
    .leftJoin(rwaTokens, eq(rwaTokens.id, investments.tokenId))
    .leftJoin(strategyMetrics, eq(strategyMetrics.strategyId, investments.strategyId))
    .where(and(eq(investments.userId, userId), eq(investments.status, 'confirmed')))
    .orderBy(asc(investments.createdAt));

  const byFund = new Map<string, typeof rows>();
  for (const r of rows) byFund.set(r.strategyId, [...(byFund.get(r.strategyId) ?? []), r]);

  return [...byFund].map(([strategyId, buys]) => {
    const putIn = buys.reduce((a, b) => a + b.amountUnits, 0n);
    const value = buys.reduce(
      (a, b) => a + (b.received != null && b.decimals != null && b.price != null ? (Number(b.received) / 10 ** b.decimals) * (b.multiplier ?? 1) * b.price : 0),
      0,
    );
    return {
      strategyId,
      putInUsd: unitsToUsd(putIn, USDC_DECIMALS),
      valueUsd: value.toFixed(2),
      buys: buys
        .map((b) => ({ id: b.id, on: nyToday(b.createdAt), amountUsd: unitsToUsd(b.amountUnits, USDC_DECIMALS), kind: b.planPaymentId ? ('sip' as const) : ('once' as const) }))
        .reverse(),
    };
  });
}
