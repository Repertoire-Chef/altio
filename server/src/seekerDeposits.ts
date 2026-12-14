import { address, type Signature } from '@solana/kit';

import type { DepositFailReason } from '../../shared/api';
import { buildUsdcTransfer, rpc, usdcUnits } from './solana';

export class DepositError extends Error {
  constructor(
    message: string,
    readonly reason: DepositFailReason = 'unknown',
  ) {
    super(message);
  }
}

const MIN_USD = 1;
const MAX_USD = 999_999.99;

/** Reads a failed simulation: which of our three reasons is it? */
export function classifySimulationError(err: unknown): DepositFailReason {
  const text = JSON.stringify(err, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
  // Token program: Custom 1 = InsufficientFunds (not enough USDC).
  if (/"Custom":1\b/.test(text)) return 'low-usdc';
  // The source USDC account missing means the Seeker wallet holds no USDC at all.
  if (/"Custom":3012|AccountNotInitialized/.test(text)) return 'low-usdc';
  if (/InvalidAccountForFee|InsufficientFundsForFee|InsufficientFundsForRent|AccountNotFound|InsufficientFunds/.test(text)) return 'low-sol';
  return 'unknown';
}

/**
 * The transfer for "Add money → From Seeker wallet": USDC from `from` (their Seeker wallet) to the user's Altio
 * wallet, unsigned, fee paid by `from`. Simulated first so a doomed transfer never opens the wallet.
 */
export async function prepareSeekerDeposit(args: { from: string; to: string; amount: string }): Promise<string> {
  if (!/^\d+(\.\d{1,2})?$/.test(args.amount)) throw new DepositError('Invalid amount');
  const n = Number(args.amount);
  if (n < MIN_USD || n > MAX_USD) throw new DepositError(`Add between $${MIN_USD} and $${MAX_USD}`);
  try {
    address(args.from);
  } catch {
    throw new DepositError('Invalid wallet address');
  }
  if (args.from === args.to) throw new DepositError('That is already your Altio wallet');

  const transaction = await buildUsdcTransfer(args.from, args.to, usdcUnits(args.amount));
  const sim = await rpc
    .simulateTransaction(transaction as never, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' })
    .send();
  if (sim.value.err) throw new DepositError('This transfer would not go through', classifySimulationError(sim.value.err));
  return transaction;
}

/** Waits up to `waitMs` for a signature to reach `confirmed`. */
export async function confirmSignature(signature: string, waitMs = 25_000): Promise<'confirmed' | 'failed' | 'pending'> {
  const deadline = Date.now() + waitMs;
  for (;;) {
    const { value } = await rpc.getSignatureStatuses([signature as Signature], { searchTransactionHistory: true }).send();
    const st = value[0];
    if (st?.err) return 'failed';
    if (st && (st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized')) return 'confirmed';
    if (Date.now() >= deadline) return 'pending';
    await new Promise((r) => setTimeout(r, 1000));
  }
}
