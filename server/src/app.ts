import { Hono } from 'hono';
import { logger } from 'hono/logger';

import { balance } from './routes/balance';
import { me } from './routes/me';
import { strategiesRoute } from './routes/strategies';
import { withdrawalsRoute } from './routes/withdrawals';

export const app = new Hono()
  .use(logger())
  .get('/health', (c) => c.json({ ok: true }))
  .route('/me', me)
  .route('/balance', balance)
  .route('/withdrawals', withdrawalsRoute)
  .route('/strategies', strategiesRoute)
  .onError((err, c) => {
    console.error(err);
    return c.json({ error: 'Something went wrong' }, 500);
  });
