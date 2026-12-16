import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError, WithdrawalResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { db } from '../db';
import { users } from '../db/schema';
import { createWithdrawal, getWithdrawal, toResponse, WithdrawalError } from '../withdrawals';

/**
 * Shared demo accounts whose sign-in is published in the README so anyone can try Altio. They can deposit, invest
 * and sell, but money can't leave them through Altio. (Their owner could still export the wallet outside the app,
 * so keep only a few dollars in them.)
 */
const WITHDRAWALS_BLOCKED = new Set(['test-1332@privy.io']);

const body = z.object({
  amount: z.string(),
  to: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('address'), address: z.string() }),
    z.object({ kind: z.literal('wallet'), walletId: z.string() }),
  ]),
  source: z.enum(['embedded', 'external']),
  idempotencyKey: z.string().min(8).max(64),
});

/** POST /withdrawals sends USDC from the user's wallet; GET /withdrawals/:id reads one back. */
export const withdrawalsRoute = new Hono<AuthVars>()
  .post('/', requireUser, async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const req = parsed.data;
    if (req.to.kind !== 'address' || req.source !== 'embedded') return c.json<ApiError>({ error: 'Not supported yet' }, 400);

    const userId = c.get('userId');
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (user?.email && WITHDRAWALS_BLOCKED.has(user.email.toLowerCase()))
      return c.json<ApiError>({ error: 'Withdrawals are turned off for the demo account' }, 403);
    if (!user?.walletId || !user.walletAddress) return c.json<ApiError>({ error: 'No wallet yet' }, 409);
    if (!user.signerAttachedAt) return c.json<ApiError>({ error: 'Your wallet isn’t set up for withdrawals yet' }, 409);

    try {
      const row = await createWithdrawal({
        userId,
        walletId: user.walletId,
        fromAddress: user.walletAddress,
        toAddress: req.to.address,
        amount: req.amount,
        idempotencyKey: req.idempotencyKey,
      });
      return c.json<WithdrawalResponse>(toResponse(row));
    } catch (e) {
      if (e instanceof WithdrawalError) return c.json<ApiError>({ error: e.message }, 400);
      throw e;
    }
  })
  .get('/:id', requireUser, async (c) => {
    const id = c.req.param('id');
    if (!z.uuid().safeParse(id).success) return c.json<ApiError>({ error: 'Not found' }, 404);
    const row = await getWithdrawal(c.get('userId'), id);
    return row ? c.json<WithdrawalResponse>(toResponse(row)) : c.json<ApiError>({ error: 'Not found' }, 404);
  });
