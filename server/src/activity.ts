import { and, desc, eq, inArray } from 'drizzle-orm';

import type { ActivityEntry } from '../../shared/api';
import { unitsToUsd } from './balance';
import { db } from './db';
import { deposits, investments, plans, sales, withdrawals } from './db/schema';
import { syncDeposits } from './deposits';
import { USDC_DECIMALS } from './solana';

const LIMIT = 100;

/**
 * The user's history, newest first: money added (from the chain), withdrawals, buys (SIP payments and Invest
 * once) and SIPs started. Only things that happened: failed buys and withdrawals are left out.
 */
export async function listActivity(userId: string, walletAddress: string | null): Promise<ActivityEntry[]> {
  // A chain hiccup shouldn't hide the rest of the history.
  if (walletAddress) await syncDeposits(userId, walletAddress).catch((e) => console.error('[activity] deposit sync failed', e));

  const [ins, outs, buys, started, sold] = await Promise.all([
    db.select().from(deposits).where(eq(deposits.userId, userId)).orderBy(desc(deposits.at)).limit(LIMIT),
    db
      .select()
      .from(withdrawals)
      .where(and(eq(withdrawals.userId, userId), inArray(withdrawals.status, ['sent', 'confirmed'])))
      .orderBy(desc(withdrawals.createdAt))
      .limit(LIMIT),
    db
      .select()
      .from(investments)
      .where(and(eq(investments.userId, userId), inArray(investments.status, ['sent', 'confirmed'])))
      .orderBy(desc(investments.createdAt))
      .limit(LIMIT),
    db.select().from(plans).where(eq(plans.userId, userId)).orderBy(desc(plans.createdAt)).limit(LIMIT),
    db.select().from(sales).where(and(eq(sales.userId, userId), eq(sales.status, 'confirmed'))).orderBy(desc(sales.createdAt)).limit(LIMIT),
  ]);

  const usd = (u: bigint) => unitsToUsd(u, USDC_DECIMALS);
  const all: ActivityEntry[] = [
    ...ins.map((d) => ({ id: d.id, kind: 'added' as const, at: d.at.toISOString(), amountUsd: usd(d.amountUnits) })),
    ...outs.map((w) => ({ id: w.id, kind: 'withdrawn' as const, at: w.createdAt.toISOString(), amountUsd: usd(w.amountUnits), toAddress: w.toAddress })),
    ...buys.map((b) => ({
      id: b.id,
      kind: b.planPaymentId ? ('sip-paid' as const) : ('invested' as const),
      at: b.createdAt.toISOString(),
      amountUsd: usd(b.amountUnits),
      strategyId: b.strategyId,
    })),
    ...sold.map((s) => ({
      id: s.id,
      kind: 'sold' as const,
      at: s.createdAt.toISOString(),
      amountUsd: usd(s.receivedUnits ?? 0n),
      strategyId: s.strategyId,
    })),
    ...started.map((p) => ({
      id: p.id,
      kind: 'sip-started' as const,
      at: p.createdAt.toISOString(),
      strategyId: p.strategyId,
      schedule: { every: p.every, day: p.day },
      amountUsd: usd(p.amountUnits),
    })),
  ];
  return all.sort((a, b) => b.at.localeCompare(a.at)).slice(0, LIMIT);
}
