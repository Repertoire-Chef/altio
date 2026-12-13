import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError, PlanResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { listPlans, pausePlan, PlanError, resumePlan, startPlan, stopPlan, updatePlan } from '../plans';

const body = z.object({
  strategyId: z.string().min(1).max(64),
  amount: z.string(),
  schedule: z.object({ every: z.enum(['week', 'month']), day: z.number().int() }),
  idempotencyKey: z.string().min(8).max(64),
});

const changes = z.object({
  amount: z.string(),
  schedule: z.object({ every: z.enum(['week', 'month']), day: z.number().int() }),
});

const action = (fn: (userId: string, id: string) => Promise<void>) =>
  async (c: import('hono').Context<AuthVars>) => {
    const id = c.req.param('id') ?? '';
    if (!z.uuid().safeParse(id).success) return c.json<ApiError>({ error: 'Not found' }, 404);
    try {
      await fn(c.get('userId'), id);
    } catch (e) {
      if (e instanceof PlanError) return c.json<ApiError>({ error: e.message }, e.status);
      throw e;
    }
    const plan = (await listPlans(c.get('userId'))).find((p) => p.id === id);
    return plan ? c.json<PlanResponse>(plan) : c.json({ ok: true });
  };

/** The user's SIPs: start one, list them, change / pause / resume / stop one. */
export const plansRoute = new Hono<AuthVars>()
  .get('/', requireUser, async (c) => c.json<PlanResponse[]>(await listPlans(c.get('userId'))))
  .post('/', requireUser, async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    try {
      const plan = await startPlan({ userId: c.get('userId'), ...parsed.data });
      const out = (await listPlans(c.get('userId'))).find((p) => p.id === plan.id);
      return out ? c.json<PlanResponse>(out) : c.json<ApiError>({ error: 'Not found' }, 404);
    } catch (e) {
      if (e instanceof PlanError) return c.json<ApiError>({ error: e.message }, e.status);
      throw e;
    }
  })
  .patch('/:id', requireUser, async (c) => {
    const parsed = changes.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    return action((userId, id) => updatePlan(userId, id, parsed.data))(c);
  })
  .post('/:id/pause', requireUser, action(pausePlan))
  .post('/:id/resume', requireUser, action(resumePlan))
  .post('/:id/stop', requireUser, action(stopPlan));
