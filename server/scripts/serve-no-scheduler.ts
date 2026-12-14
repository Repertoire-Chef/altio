/**
 * The API only: no SIP scheduler, catalogue sync or background refreshes. For testing app flows against a local
 * server without any chance of a scheduled payment. Usage: npm run dev:api
 */
import { serve } from '@hono/node-server';

import { app } from '../src/app';
import { env } from '../src/env';

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`API only (no scheduler) on http://localhost:${info.port} (${env.SOLANA_CLUSTER})`);
});
