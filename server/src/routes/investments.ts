import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError, InvestmentResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { db } from '../db';
import { users } from '../db/schema';
import { createInvestment, getInvestment, InvestmentError, toResponse } from '../investments';

const body = z.object({
  strategyId: z.string().min(1).max(64),
  amount: z.string(),
  idempotencyKey: z.string().min(8).max(64),
});

/** POST /investments buys a strategy once with the user's USDC; GET /investments/:id reads one back. */
export const investmentsRoute = new Hono<AuthVars>()
  .post('/', requireUser, async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const req = parsed.data;

    const userId = c.get('userId');
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    if (!user?.walletId || !user.walletAddress) return c.json<ApiError>({ error: 'No wallet yet' }, 409);
    if (!user.signerAttachedAt) return c.json<ApiError>({ error: 'Your wallet isn’t set up for investing yet' }, 409);

    try {
      const row = await createInvestment({
        userId,
        walletId: user.walletId,
        walletAddress: user.walletAddress,
        strategyId: req.strategyId,
        amount: req.amount,
        idempotencyKey: req.idempotencyKey,
      });
      return c.json<InvestmentResponse>(toResponse(row));
    } catch (e) {
      if (e instanceof InvestmentError) return c.json<ApiError>({ error: e.message }, e.status);
      throw e;
    }
  })
  .get('/:id', requireUser, async (c) => {
    const id = c.req.param('id');
    if (!z.uuid().safeParse(id).success) return c.json<ApiError>({ error: 'Not found' }, 404);
    const row = await getInvestment(c.get('userId'), id);
    return row ? c.json<InvestmentResponse>(toResponse(row)) : c.json<ApiError>({ error: 'Not found' }, 404);
  });
