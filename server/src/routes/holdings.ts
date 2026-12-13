import { Hono } from 'hono';

import type { FundHistoryResponse, HoldingResponse } from '../../../shared/api';
import { requireUser, type AuthVars } from '../auth';
import { fundHistory } from '../history';
import { listHoldings } from '../holdings';

/** GET /holdings: what the user holds in each fund (SIP and Invest once together). GET /holdings/:id/history: one fund's history. */
export const holdingsRoute = new Hono<AuthVars>()
  .get('/', requireUser, async (c) => c.json<HoldingResponse[]>(await listHoldings(c.get('userId'))))
  .get('/:strategyId/history', requireUser, async (c) =>
    c.json<FundHistoryResponse>(await fundHistory(c.get('userId'), c.req.param('strategyId').slice(0, 64))),
  );
