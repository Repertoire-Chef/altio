import { eq } from 'drizzle-orm';
import { Hono } from 'hono';

import type { BalanceResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { getBalance } from '../balance';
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
  return c.json<BalanceResponse>(await getBalance(address));
});
