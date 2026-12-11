import { Hono } from 'hono';

import type { StrategiesResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { listStrategies } from '../strategies';

/** GET /strategies: everything a user can invest in, with the latest live figures (read from our database). */
export const strategiesRoute = new Hono<AuthVars>().get('/', requireUser, async (c) =>
  c.json<StrategiesResponse>({ strategies: await listStrategies() }),
);
