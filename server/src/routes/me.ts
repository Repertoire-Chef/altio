import { Hono } from 'hono';

import type { MeResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { db } from '../db';
import { users } from '../db/schema';
import { privy, summarizeUser } from '../privy';

/** GET /me — who is signed in, and their wallet. Also records the user on first visit. */
export const me = new Hono<AuthVars>().get('/', requireUser, async (c) => {
  const userId = c.get('userId');
  const { email, wallet } = summarizeUser(await privy.users()._get(userId));

  await db
    .insert(users)
    .values({ id: userId, email, walletId: wallet?.id ?? null, walletAddress: wallet?.address ?? null })
    .onConflictDoUpdate({
      target: users.id,
      set: { email, walletId: wallet?.id ?? null, walletAddress: wallet?.address ?? null, updatedAt: new Date() },
    });

  return c.json<MeResponse>({ userId, email, wallet });
});
