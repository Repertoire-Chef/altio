/**
 * Runs a sale up to (not including) signing, on mainnet, against a user's real holdings: plan, Titan quote,
 * build, safety check, simulation. Nothing is signed, sent or written.
 *   npm run sell:dry-run -- <user email or wallet> <strategy> <dollars|all>
 *   npm run sell:dry-run -- test-1332@privy.io sp500 5
 */
import { eq, or } from 'drizzle-orm';

import { db } from '../src/db';
import { users } from '../src/db/schema';
import { dryRunSale } from '../src/sales';

const [who, strategyId = 'sp500', amount = '5'] = process.argv.slice(2);
if (!who) {
  console.error('Usage: npm run sell:dry-run -- <user email or wallet> <strategy> <dollars|all>');
  process.exit(1);
}
const [user] = await db.select().from(users).where(or(eq(users.email, who), eq(users.walletAddress, who)));
if (!user?.walletAddress) {
  console.error('No such user with a wallet');
  process.exit(1);
}
try {
  const r = await dryRunSale(user.id, user.walletAddress, strategyId, amount);
  console.log(`${strategyId}: holding $${r.value}, put in $${r.putIn}; selling ${amount}:`);
  for (const l of r.legs) console.log('  ' + l);
} catch (e) {
  console.log(`${strategyId}: FAILED ${e instanceof Error ? e.message : e}`);
}
process.exit(0);
