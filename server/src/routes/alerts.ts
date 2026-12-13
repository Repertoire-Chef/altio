import { Hono } from 'hono';
import { z } from 'zod';

import type { AlertsResponse, ApiError, NotificationSettings } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { getSettings, listAlerts, markRead, updateSettings } from '../notifications';

const read = z.object({ id: z.string().uuid().optional() });
const settings = z.object({ missed: z.boolean(), paid: z.boolean(), money: z.boolean() }).partial();

/** The in-app Alerts list (last 30 days), read state, and Profile's notification switches. */
export const alertsRoute = new Hono<AuthVars>()
  .get('/', requireUser, async (c) => {
    const alerts = await listAlerts(c.get('userId'));
    return c.json<AlertsResponse>({ alerts, unread: alerts.filter((a) => !a.read).length });
  })
  .post('/read', requireUser, async (c) => {
    const parsed = read.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    await markRead(c.get('userId'), parsed.data.id);
    return c.json({ ok: true });
  })
  .get('/settings', requireUser, async (c) => c.json<NotificationSettings>(await getSettings(c.get('userId'))))
  .patch('/settings', requireUser, async (c) => {
    const parsed = settings.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json<ApiError>({ error: 'Invalid request' }, 400);
    return c.json<NotificationSettings>(await updateSettings(c.get('userId'), parsed.data));
  });
