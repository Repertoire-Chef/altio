import { Hono } from 'hono';

import type { HoldingResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { listHoldings } from '../holdings';

/** GET /holdings: what the user holds in each fund (SIP and Invest once together). */
export const holdingsRoute = new Hono<AuthVars>().get('/', requireUser, async (c) => c.json<HoldingResponse[]>(await listHoldings(c.get('userId'))));
