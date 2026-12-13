import { eq } from 'drizzle-orm';
import { Hono } from 'hono';

import type { BalanceResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { getBalance } from '../balance';
import { listHoldings } from '../holdings';
import { CATALOG } from '../strategies/catalog';
import { db } from '../db';
import { users } from '../db/schema';
import { privy, summarizeUser } from '../privy';

/** The signed-in user's wallet address: saved by GET /me, else asked from Privy. */
export async function walletAddressOf(userId: string): Promise<string | null> {
  const [row] = await db.select({ address: users.walletAddress }).from(users).where(eq(users.id, userId));
  if (row?.address) return row.address;
  return summarizeUser(await privy.users()._get(userId)).wallet?.address ?? null;
}

/** GET /balance: the user's cash and holdings in dollars. */
export const balance = new Hono<AuthVars>().get('/', requireUser, async (c) => {
  const address = await walletAddressOf(c.get('userId'));
  if (!address) return c.json({ error: 'No wallet yet' }, 409);
  const [bal, held] = await Promise.all([getBalance(address), listHoldings(c.get('userId'))]);
  // Fund positions are valued from what we bought (tokens × price), the same figures as the fund pages.
  const holdings = held.map((h) => ({ assetId: h.strategyId, name: CATALOG.find((e) => e.id === h.strategyId)?.name ?? h.strategyId, usd: h.valueUsd }));
  const total = holdings.reduce((a, h) => a + Number(h.usd), Number(bal.cash.usd));
  return c.json<BalanceResponse>({ ...bal, holdings, totalUsd: total.toFixed(2) });
});
