import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError, SaleQuoteResponse, SaleResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { db } from '../db';
import { users } from '../db/schema';
import { createSale, getSale, quoteSale, SaleError, toSaleResponse } from '../sales';

const quoteBody = z.object({ strategyId: z.string().min(1).max(64), amount: z.string().max(16).optional(), all: z.boolean().optional() });
const body = quoteBody.extend({ idempotencyKey: z.string().min(8).max(64) });

const failed = (e: unknown) => (e instanceof SaleError ? { error: e.message, status: e.status } : null);

/** Sell part or all of a fund back to cash (DESIGN.md §6.8). */
export const salesRoute = new Hono<AuthVars>()
  .post('/quote', requireUser, async (c) => {
    const parsed = quoteBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const [user] = await db.select().from(users).where(eq(users.id, c.get('userId')));
    if (!user?.walletAddress) return c.json<ApiError>({ error: 'No wallet yet' }, 409);
    try {
      return c.json<SaleQuoteResponse>(await quoteSale({ userId: user.id, walletAddress: user.walletAddress, ...parsed.data }));
    } catch (e) {
      const f = failed(e);
      if (f) return c.json<ApiError>({ error: f.error }, f.status);
      throw e;
    }
  })
  .post('/', requireUser, async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const [user] = await db.select().from(users).where(eq(users.id, c.get('userId')));
    if (!user?.walletId || !user.walletAddress || !user.signerAttachedAt) return c.json<ApiError>({ error: 'Your wallet isn’t set up for selling yet' }, 409);
    try {
      const sale = await createSale({ userId: user.id, walletId: user.walletId, walletAddress: user.walletAddress, ...parsed.data });
      return c.json<SaleResponse>(await toSaleResponse(sale));
    } catch (e) {
      const f = failed(e);
      if (f) return c.json<ApiError>({ error: f.error }, f.status);
      throw e;
    }
  })
  .get('/:id', requireUser, async (c) => {
    const id = c.req.param('id');
    if (!z.uuid().safeParse(id).success) return c.json<ApiError>({ error: 'Not found' }, 404);
    const sale = await getSale(c.get('userId'), id);
    return sale ? c.json<SaleResponse>(await toSaleResponse(sale)) : c.json<ApiError>({ error: 'Not found' }, 404);
  });
