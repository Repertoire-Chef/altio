/**
 * Builds the latest withdrawal's transfer the way the server now sends it (our fee payer pays) and simulates it on
 * the chain without signatures. Moves no money:
 *   npm run withdraw:dry-run
 */
import { createKeyPairSignerFromBytes, getBase58Encoder } from '@solana/kit';
import { desc } from 'drizzle-orm';

import { db } from '../src/db';
import { withdrawals } from '../src/db/schema';
import { env } from '../src/env';
import { buildUsdcTransfer, rpc } from '../src/solana';

async function main() {
  const w = await db.query.withdrawals.findFirst({ orderBy: desc(withdrawals.createdAt) });
  if (!w) throw new Error('No withdrawals yet');
  const payer = await createKeyPairSignerFromBytes(getBase58Encoder().encode(env.FEE_PAYER_SECRET!));
  const tx = await buildUsdcTransfer(w.fromAddress, w.toAddress, w.amountUnits, payer.address);
  const { value } = await rpc
    .simulateTransaction(tx as never, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true })
    .send();
  console.log(value.err ? `simulation FAILED: ${JSON.stringify(value.err)}` : 'simulation ok');
  console.log((value.logs ?? []).slice(-4).join('\n'));
  process.exit(value.err ? 1 : 0);
}
main();
