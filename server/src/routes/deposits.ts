import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError, ConfirmDepositResponse, PrepareDepositResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { env } from '../env';
import { confirmSignature, DepositError, prepareSeekerDeposit } from '../seekerDeposits';
import { walletAddressOf } from './balance';

const prepareBody = z.object({ from: z.string().min(32).max(44), amount: z.string() });
const confirmBody = z.object({ signature: z.string().min(80).max(100) });

/** POST /deposits/prepare and /deposits/confirm: add money from a Seeker wallet. */
export const depositsRoute = new Hono<AuthVars>()
  .post('/prepare', requireUser, async (c) => {
    const parsed = prepareBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const to = await walletAddressOf(c.get('userId'));
    if (!to) return c.json<ApiError>({ error: 'No wallet yet' }, 409);
    try {
      const transaction = await prepareSeekerDeposit({ from: parsed.data.from, to, amount: parsed.data.amount });
      return c.json<PrepareDepositResponse>({ transaction, cluster: env.SOLANA_CLUSTER });
    } catch (e) {
      if (e instanceof DepositError) return c.json({ error: e.message, reason: e.reason }, e.reason === 'unknown' ? 400 : 409);
      throw e;
    }
  })
  .post('/confirm', requireUser, async (c) => {
    const parsed = confirmBody.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    const status = await confirmSignature(parsed.data.signature);
    return c.json<ConfirmDepositResponse>({ status, cluster: env.SOLANA_CLUSTER });
  });
