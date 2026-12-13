/**
 * Finds every Solana token of our assets on CoinGecko and runs the eligibility checks now (the server also does
 * this on start and every 6 hours). Prints one line per token of an enabled issuer.
 *   npm run tokens:sync
 */
import { syncCatalog } from '../src/strategies';
import { syncTokens } from '../src/strategies/tokens';

await syncCatalog();
const lines = await syncTokens();
console.log(lines.join('\n'));
process.exit(0);
