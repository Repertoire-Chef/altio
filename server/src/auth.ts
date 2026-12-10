import { createMiddleware } from 'hono/factory';

import { privy } from './privy';

export type AuthVars = { Variables: { userId: string } };

/** Requires `Authorization: Bearer <Privy access token>`; sets `userId` (the Privy DID). */
export const requireUser = createMiddleware<AuthVars>(async (c, next) => {
  const token = c.req.header('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return c.json({ error: 'Not signed in' }, 401);
  try {
    const claims = await privy.utils().auth().verifyAccessToken(token);
    c.set('userId', claims.user_id);
  } catch {
    return c.json({ error: 'Not signed in' }, 401);
  }
  await next();
});
