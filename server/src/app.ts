import { Hono } from 'hono';
import { logger } from 'hono/logger';

import { balance } from './routes/balance';
import { investmentsRoute } from './routes/investments';
import { activityRoute } from './routes/activity';
import { holdingsRoute } from './routes/holdings';
import { plansRoute } from './routes/plans';
import { alertsRoute } from './routes/alerts';
import { pushTokensRoute } from './routes/pushTokens';
import { salesRoute } from './routes/sales';
import { me } from './routes/me';
import { strategiesRoute } from './routes/strategies';
import { withdrawalsRoute } from './routes/withdrawals';
import { depositsRoute } from './routes/deposits';

export const app = new Hono()
  .use(logger())
  .get('/health', (c) => c.json({ ok: true }))
  .route('/me', me)
  .route('/balance', balance)
  .route('/withdrawals', withdrawalsRoute)
  .route('/deposits', depositsRoute)
  .route('/strategies', strategiesRoute)
  .route('/investments', investmentsRoute)
  .route('/plans', plansRoute)
  .route('/holdings', holdingsRoute)
  .route('/activity', activityRoute)
  .route('/sales', salesRoute)
  .route('/push-tokens', pushTokensRoute)
  .route('/alerts', alertsRoute)
  .onError((err, c) => {
    console.error(err);
    return c.json({ error: 'Something went wrong' }, 500);
  });
