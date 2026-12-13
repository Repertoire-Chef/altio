import { Hono } from 'hono';
import { z } from 'zod';

import type { ApiError } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { deleteToken, PushTokenError, saveToken } from '../notifications';

const body = z.object({ token: z.string().min(10).max(200), platform: z.enum(['android', 'ios']) });
const remove = z.object({ token: z.string().min(10).max(200) });

/** This device's Expo push token: saved after sign-in, removed on sign-out. */
export const pushTokensRoute = new Hono<AuthVars>()
  .post('/', requireUser, async (c) => {
    const parsed = body.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    try {
      await saveToken(c.get('userId'), parsed.data.token, parsed.data.platform);
    } catch (e) {
      if (e instanceof PushTokenError) return c.json<ApiError>({ error: e.message }, 400);
      throw e;
    }
    return c.json({ ok: true });
  })
  .delete('/', requireUser, async (c) => {
    const parsed = remove.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    await deleteToken(c.get('userId'), parsed.data.token);
    return c.json({ ok: true });
  });
