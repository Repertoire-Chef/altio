import { Hono } from 'hono';

import type { ActivityEntry } from '../../../shared/api';
import { listActivity } from '../activity';
import { requireUser, type AuthVars } from '../auth';
import { walletAddressOf } from './balance';

/** GET /activity: the user's history, newest first. */
export const activityRoute = new Hono<AuthVars>().get('/', requireUser, async (c) =>
  c.json<ActivityEntry[]>(await listActivity(c.get('userId'), await walletAddressOf(c.get('userId')))),
);
