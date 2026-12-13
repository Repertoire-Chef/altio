import { eq } from 'drizzle-orm';
import { Hono } from 'hono';

import type { MeResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { db } from '../db';
import { users } from '../db/schema';
import { env } from '../env';
import { firstNameOf, generatedName } from '../names';
import { privy, summarizeUser } from '../privy';
import { SIGNER_ID, signerAttached } from '../signer';

/**
 * GET /me: who is signed in, their wallet, and whether our server signer is on it.
 * Also records the user on first visit.
 */
export const me = new Hono<AuthVars>().get('/', requireUser, async (c) => {
  const userId = c.get('userId');
  const { email, googleName, wallet } = summarizeUser(await privy.users()._get(userId));
  const row = { email, walletId: wallet?.id ?? null, walletAddress: wallet?.address ?? null };

  await db
    .insert(users)
    .values({ id: userId, ...row })
    .onConflictDoUpdate({ target: users.id, set: { ...row, updatedAt: new Date() } });

  // The name to greet by: Google's first name when there is one, else a generated one kept for good.
  const [saved] = await db.select({ name: users.displayName, source: users.nameSource }).from(users).where(eq(users.id, userId));
  const fromGoogle = firstNameOf(googleName);
  let name = saved?.name ?? null;
  if (fromGoogle && (saved?.source !== 'google' || saved.name !== fromGoogle)) {
    name = fromGoogle;
    await db.update(users).set({ displayName: name, nameSource: 'google' }).where(eq(users.id, userId));
  } else if (!name) {
    name = generatedName(userId);
    await db.update(users).set({ displayName: name, nameSource: 'generated' }).where(eq(users.id, userId));
  }

  // The signer can only be checked once there is a policy and a server-side wallet id.
  const policyId = env.PRIVY_SIGNER_POLICY_ID;
  let signer: MeResponse['signer'] = null;
  if (policyId && wallet?.id) {
    const attached = await signerAttached(wallet.id);
    signer = { signerId: SIGNER_ID, policyId, attached };
    const [saved] = await db.select({ at: users.signerAttachedAt }).from(users).where(eq(users.id, userId));
    // Keep the first time we saw it attached; clear it if it was removed.
    if (attached !== Boolean(saved?.at)) {
      await db.update(users).set({ signerAttachedAt: attached ? new Date() : null }).where(eq(users.id, userId));
    }
  }

  return c.json<MeResponse>({ userId, email, name, wallet, signer });
});
