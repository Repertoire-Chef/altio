import {
  address,
  getBase64Encoder,
  getBase64EncodedWireTransaction,
  getSignatureFromTransaction,
  getTransactionDecoder,
  isAddress,
  partiallySignTransaction,
  type Signature,
} from '@solana/kit';
import { and, eq, gt, inArray, sql } from 'drizzle-orm';

import type { WithdrawalResponse } from '../../shared/api';
import { usdcBalanceUnits, unitsToUsd } from './balance';
import { db } from './db';
import { withdrawals } from './db/schema';
import { env } from './env';
import { getFeePayer } from './investments';
import { MAX_TRANSFER_USD, signAsUser } from './signer';
import { buildUsdcTransfer, PROGRAMS, rpc, USDC_DECIMALS, usdcUnits } from './solana';

export const MIN_WITHDRAW_USD = 1;

/** A problem with the request itself; the route answers 400 with this message. */
export class WithdrawalError extends Error {}

type Row = typeof withdrawals.$inferSelect;

export const toResponse = (w: Row): WithdrawalResponse => ({
  id: w.id,
  status: w.status,
  amountUsd: unitsToUsd(w.amountUnits, USDC_DECIMALS),
  toAddress: w.toAddress,
  txHash: w.txHash,
  cluster: env.SOLANA_CLUSTER,
  createdAt: w.createdAt.toISOString(),
});

/** "12.50" → base units, or a WithdrawalError for anything that isn't a plain positive dollar amount. */
function parseAmount(amount: string): bigint {
  if (!/^\d{1,7}(\.\d{1,6})?$/.test(amount)) throw new WithdrawalError('Enter an amount in dollars');
  const units = usdcUnits(amount);
  if (units < usdcUnits(MIN_WITHDRAW_USD)) throw new WithdrawalError(`Withdraw at least $${MIN_WITHDRAW_USD}`);
  if (units > usdcUnits(MAX_TRANSFER_USD)) throw new WithdrawalError(`Withdraw at most $${MAX_TRANSFER_USD} at a time`);
  return units;
}

/**
 * The destination must be a wallet: not our own wallet, not a token account (USDC sent to a token
 * account's own token account is stuck), not a program.
 */
async function checkDestination(to: string, from: string) {
  if (!isAddress(to)) throw new WithdrawalError('That isn’t a Solana address');
  if (to === from) throw new WithdrawalError('That’s your own [Brand] wallet');
  const { value } = await rpc.getAccountInfo(address(to), { encoding: 'base64' }).send();
  if (!value) return; // A brand-new wallet: fine.
  if (value.executable) throw new WithdrawalError('That address is a program, not a wallet');
  if (value.owner === PROGRAMS.token || value.owner === PROGRAMS.token2022)
    throw new WithdrawalError('That address belongs to a token, not a wallet. Use the wallet address instead');
}

/**
 * Sends USDC from the user's embedded wallet. Safe to call again with the same idempotency key: it
 * returns the first attempt instead of sending twice.
 */
export async function createWithdrawal(input: {
  userId: string;
  walletId: string;
  fromAddress: string;
  toAddress: string;
  amount: string;
  idempotencyKey: string;
}): Promise<Row> {
  const amountUnits = parseAmount(input.amount);

  const existing = await findByKey(input.userId, input.idempotencyKey);
  if (existing) return existing;

  await checkDestination(input.toAddress, input.fromAddress);

  // One withdrawal per user at a time: the balance check and the new row happen under a lock, and
  // money already on its way counts as spent.
  const row = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.userId}))`);
    const again = await tx.query.withdrawals.findFirst({
      where: and(eq(withdrawals.userId, input.userId), eq(withdrawals.idempotencyKey, input.idempotencyKey)),
    });
    if (again) return again;

    const [inFlight] = await tx
      .select({ units: sql<string>`coalesce(sum(${withdrawals.amountUnits}), 0)` })
      .from(withdrawals)
      .where(
        and(
          eq(withdrawals.userId, input.userId),
          inArray(withdrawals.status, ['pending', 'sent']),
          gt(withdrawals.createdAt, sql`now() - interval '2 minutes'`),
        ),
      );
    const available = (await usdcBalanceUnits(input.fromAddress)) - BigInt(inFlight?.units ?? 0);
    if (amountUnits > available) {
      const left = Number(unitsToUsd(available > 0n ? available : 0n, USDC_DECIMALS)).toFixed(2);
      throw new WithdrawalError(`You have $${left} in cash`);
    }

    const [created] = await tx
      .insert(withdrawals)
      .values({ userId: input.userId, idempotencyKey: input.idempotencyKey, amountUnits, fromAddress: input.fromAddress, toAddress: input.toAddress })
      .returning();
    return created!;
  });
  if (row.status !== 'pending' || row.txHash) return row;

  // Send. Our fee payer pays the fee and the recipient's new token account; the user's wallet signs through
  // Privy (checked against the signer policy), then the fee payer co-signs. The hash is saved before sending,
  // so a retry with the same key never sends a second transfer.
  try {
    const payer = await getFeePayer();
    const unsigned = await buildUsdcTransfer(row.fromAddress, row.toAddress, row.amountUnits, payer.address);
    const signedByUser = await signAsUser(input.walletId, unsigned);
    const decoded = getTransactionDecoder().decode(getBase64Encoder().encode(signedByUser));
    const signed = await partiallySignTransaction([payer.keyPair], decoded);
    const sent = await update(row.id, { status: 'sent', txHash: getSignatureFromTransaction(signed) });
    await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: 'base64' }).send();
    return await waitForConfirmation(sent);
  } catch (e) {
    console.error('withdrawal send failed', row.id, e instanceof Error ? e.message : e);
    return update(row.id, { status: 'failed', error: e instanceof Error ? e.message.slice(0, 500) : 'unknown' });
  }
}

/** The user's withdrawal; refreshes its status from the chain if it's still on its way. */
export async function getWithdrawal(userId: string, id: string): Promise<Row | null> {
  const row = await db.query.withdrawals.findFirst({ where: and(eq(withdrawals.id, id), eq(withdrawals.userId, userId)) });
  if (!row) return null;
  return row.status === 'sent' ? checkStatus(row) : row;
}

/** Polls the chain for up to ~20s; leaves it 'sent' if it hasn't landed by then. */
async function waitForConfirmation(row: Row): Promise<Row> {
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const next = await checkStatus(row);
    if (next.status !== 'sent') return next;
  }
  return row;
}

async function checkStatus(row: Row): Promise<Row> {
  if (!row.txHash) return row;
  const { value } = await rpc.getSignatureStatuses([row.txHash as Signature]).send();
  const s = value[0];
  if (!s) return row;
  if (s.err) return update(row.id, { status: 'failed', error: JSON.stringify(s.err) });
  if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') return update(row.id, { status: 'confirmed' });
  return row;
}

async function findByKey(userId: string, key: string) {
  return db.query.withdrawals.findFirst({ where: and(eq(withdrawals.userId, userId), eq(withdrawals.idempotencyKey, key)) });
}

async function update(id: string, set: Partial<Pick<Row, 'status' | 'txHash' | 'error'>>): Promise<Row> {
  const [row] = await db
    .update(withdrawals)
    .set({ ...set, updatedAt: new Date() })
    .where(eq(withdrawals.id, id))
    .returning();
  return row!;
}
