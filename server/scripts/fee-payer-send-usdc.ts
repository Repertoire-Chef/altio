/**
 * Sends USDC from our fee-payer wallet (FEE_PAYER_SECRET) to a wallet, e.g. USDC sent to it by mistake.
 * The fee payer pays the fee and, if needed, the recipient's token account. Mainnet (SOLANA_CLUSTER).
 *
 * Without --send it only shows what it would do:
 *   npm run feepayer:send-usdc -- <to-wallet> <amount>
 *   npm run feepayer:send-usdc -- <to-wallet> <amount> --send
 */
import {
  createKeyPairSignerFromBytes,
  getBase58Encoder,
  getBase64Encoder,
  getBase64EncodedWireTransaction,
  getTransactionDecoder,
  partiallySignTransaction,
  type Signature,
} from '@solana/kit';

import { env } from '../src/env';
import { buildUsdcTransfer, rpc, usdcUnits } from '../src/solana';
import { usdcBalanceUnits, unitsToUsd } from '../src/balance';

const [to, amount, flag] = process.argv.slice(2);
if (!to || !amount || !/^\d+(\.\d{1,6})?$/.test(amount)) {
  console.error('Usage: npm run feepayer:send-usdc -- <to-wallet> <amount> [--send]');
  process.exit(1);
}
if (!env.FEE_PAYER_SECRET) {
  console.error('FEE_PAYER_SECRET is not set.');
  process.exit(1);
}

const payer = await createKeyPairSignerFromBytes(getBase58Encoder().encode(env.FEE_PAYER_SECRET));
const units = usdcUnits(amount);
const have = await usdcBalanceUnits(payer.address);
console.log(`From ${payer.address} (has ${unitsToUsd(have, 6)} USDC)\nTo   ${to}\nSend ${unitsToUsd(units, 6)} USDC on ${env.SOLANA_CLUSTER}`);
if (units > have) {
  console.error('Not enough USDC.');
  process.exit(1);
}
if (flag !== '--send') {
  console.log('Preview only. Add --send to send it.');
  process.exit(0);
}

const unsigned = await buildUsdcTransfer(payer.address, to, units);
const tx = getTransactionDecoder().decode(getBase64Encoder().encode(unsigned));
const signed = await partiallySignTransaction([payer.keyPair], tx);
const hash = await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64' }).send();
console.log(`Sent: ${hash}`);
for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  const { value } = await rpc.getSignatureStatuses([hash as Signature]).send();
  const s = value[0];
  if (s?.err) {
    console.error('Failed:', JSON.stringify(s.err, (_, v) => (typeof v === 'bigint' ? String(v) : v)));
    process.exit(1);
  }
  if (s?.confirmationStatus === 'confirmed' || s?.confirmationStatus === 'finalized') {
    console.log(`Confirmed: https://orbmarkets.io/tx/${hash}/history?cluster=mainnet-beta`);
    process.exit(0);
  }
}
console.log('Not confirmed after 30s; check the hash above in an explorer.');
process.exit(0);
