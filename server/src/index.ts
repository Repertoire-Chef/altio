import { serve } from '@hono/node-server';

import { app } from './app';
import { env } from './env';
import { startMetricsRefresh, syncCatalog } from './strategies';
import { startPlanScheduler } from './plans';
import { startTokenSync } from './strategies/tokens';

await syncCatalog();
startTokenSync();
startMetricsRefresh();
await startPlanScheduler();

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`Server on http://localhost:${info.port} (${env.SOLANA_CLUSTER})`);
});
