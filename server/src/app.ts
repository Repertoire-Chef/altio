import { Hono } from 'hono';
import { logger } from 'hono/logger';

import { me } from './routes/me';

export const app = new Hono()
  .use(logger())
  .get('/health', (c) => c.json({ ok: true }))
  .route('/me', me)
  .onError((err, c) => {
    console.error(err);
    return c.json({ error: 'Something went wrong' }, 500);
  });
