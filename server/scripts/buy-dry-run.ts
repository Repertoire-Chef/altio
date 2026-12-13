/**
 * Runs a buy up to (not including) signing, on mainnet: Titan quote, build, safety check, simulation.
 * A wallet holding USDC and SOL stands in for the user and the fee payer, so no money moves.
 *   npm run buy:dry-run -- sp500,gold 50
 */
import { address } from '@solana/kit';

import { dryRunBuy } from '../src/investments';
import { rpc, USDC_MINT } from '../src/solana';

const [strategyIds = 'sp500', amount = '50'] = process.argv.slice(2);

/** A system-owned wallet with SOL and at least $1,000 USDC, from recent USDC transactions. */
async function standIn(): Promise<string> {
  const sigs = await rpc.getSignaturesForAddress(USDC_MINT, { limit: 40 }).send();
  const seen = new Set<string>();
  for (const s of sigs) {
    if (s.err) continue;
    // Newer transaction versions this client can't read are skipped.
    const tx = await rpc
      .getTransaction(s.signature, { encoding: 'json', maxSupportedTransactionVersion: 0 })
      .send()
      .catch(() => null);
    for (const b of tx?.meta?.postTokenBalances ?? []) {
      if (b.mint !== USDC_MINT || !b.owner || seen.has(b.owner)) continue;
      seen.add(b.owner);
      if (Number(b.uiTokenAmount.amount) < 1_000_000_000) continue;
      const { value: o } = await rpc.getAccountInfo(address(b.owner), { encoding: 'base64' }).send();
      if (o && o.owner === '11111111111111111111111111111111' && o.lamports > 50_000_000n) return b.owner;
    }
  }
  throw new Error('No stand-in wallet found');
}

const wallet = await standIn();
for (const id of strategyIds.split(',')) {
  try {
    const r = await dryRunBuy(id, amount, wallet, wallet);
    console.log(`${id}: OK, $${amount} -> ${r.units.toFixed(6)} units via ${r.tokenId} (tx ${r.bytes} bytes, simulation passed)\n    quotes: ${r.others.join(', ')}`);
  } catch (e) {
    console.log(`${id}: FAILED ${e instanceof Error ? e.message : e}`);
  }
  await new Promise((r) => setTimeout(r, 1200));
}
process.exit(0);
