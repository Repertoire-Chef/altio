import {
  AccountRole,
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  compressTransactionMessageUsingAddressLookupTables,
  createKeyPairSignerFromBytes,
  createTransactionMessage,
  getBase58Encoder,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getTransactionDecoder,
  partiallySignTransaction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Base64EncodedWireTransaction,
  type Instruction,
  type KeyPairSigner,
  type Signature,
} from '@solana/kit';
import { getSetComputeUnitLimitInstruction, getSetComputeUnitPriceInstruction } from '@solana-program/compute-budget';
import { findAssociatedTokenPda } from '@solana-program/token';
import { and, eq, gt, inArray, sql } from 'drizzle-orm';

import type { InvestmentResponse } from '../../shared/api';
import { usdcBalanceUnits, unitsToUsd } from './balance';
import { db } from './db';
import { investments, withdrawals } from './db/schema';
import { env } from './env';
import { privy } from './privy';
import { PROGRAMS, rpc, USDC_DECIMALS, USDC_MINT, usdcUnits } from './solana';
import { CATALOG } from './strategies/catalog';
import { eligibleTokens } from './strategies/tokens';
import { TITAN_PROGRAM, titanQuote, TitanError, type TitanQuote } from './titan';

/** Same limits as Start a SIP: from $10, and at most $1,000 per buy while this is new. */
export const MIN_INVEST_USD = 10;
export const MAX_INVEST_USD = 1000;
/** 1%: tokens here trade in thin pools, and a failed buy costs the user a retry, not money. */
export const SLIPPAGE_BPS = 100;
/** Priority fee, micro-lamports per compute unit. ~270k units → ~0.00003 SOL; paid by our fee payer. */
const PRIORITY_MICRO_LAMPORTS = 100_000n;

/**
 * A problem with the request; the route answers 400 (or 409 for setup problems) with this message. `code` 'cash'
 * marks not enough cash (the scheduler records it as the reason a SIP payment was missed).
 */
export class InvestmentError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 409 = 400,
    readonly code?: 'cash',
  ) {
    super(message);
  }
}

export type Row = typeof investments.$inferSelect;

export const toResponse = (r: Row): InvestmentResponse => ({
  id: r.id,
  strategyId: r.strategyId,
  status: r.status,
  amountUsd: unitsToUsd(r.amountUnits, USDC_DECIMALS),
  txHash: r.txHash,
  cluster: env.SOLANA_CLUSTER,
  createdAt: r.createdAt.toISOString(),
});

/** A token a buy can go to: one per eligible issuer of the strategy's asset (strategies/tokens.ts). */
type Candidate = { tokenId: string; issuerId: string; mint: string; multiplier: number };

async function candidates(strategyId: string): Promise<Candidate[]> {
  const entry = CATALOG.find((e) => e.id === strategyId);
  if (!entry) throw new InvestmentError('Unknown strategy');
  if (entry.data.type !== 'rwa') throw new InvestmentError('Investing in this one isn’t available yet');
  const tokens = await eligibleTokens(entry.data.rwaId);
  if (!tokens.length) throw new InvestmentError('This one can’t be bought right now. Please try again later', 409);
  return tokens.map((t) => ({ tokenId: t.id, issuerId: t.issuerId, mint: t.mint, multiplier: t.multiplier ?? 1 }));
}

let feePayer: Promise<KeyPairSigner> | undefined;
export function getFeePayer() {
  if (!env.FEE_PAYER_SECRET) throw new InvestmentError('Buying isn’t set up on this server yet', 409);
  feePayer ??= createKeyPairSignerFromBytes(getBase58Encoder().encode(env.FEE_PAYER_SECRET));
  return feePayer;
}

function parseAmount(amount: string): bigint {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount)) throw new InvestmentError('Enter an amount in dollars');
  const units = usdcUnits(amount);
  if (units < usdcUnits(MIN_INVEST_USD)) throw new InvestmentError(`Invest at least $${MIN_INVEST_USD}`);
  if (units > usdcUnits(MAX_INVEST_USD)) throw new InvestmentError(`Invest at most $${MAX_INVEST_USD.toLocaleString('en-US')} at a time`);
  return units;
}

/**
 * Buys a strategy once with the user's USDC. Safe to call again with the same idempotency key: it returns
 * the first attempt instead of buying twice.
 *
 * 1. Quote every candidate token on Titan (our fee payer pays fees and rent) and keep the best.
 * 2. Build the transaction, check it only calls Titan and pays out to the user's own token account,
 *    and simulate it.
 * 3. The user's wallet signs through Privy (our signer, limited by the policy), our fee payer co-signs,
 *    and we send it and wait for it to confirm.
 */
export async function createInvestment(input: {
  userId: string;
  walletId: string;
  walletAddress: string;
  strategyId: string;
  amount: string;
  idempotencyKey: string;
  /** For a SIP payment: the plan_payments row this buy pays. */
  planPaymentId?: string;
}): Promise<Row> {
  if (env.SOLANA_CLUSTER !== 'mainnet-beta') throw new InvestmentError('Investing works on mainnet only', 409);
  const amountUnits = parseAmount(input.amount);
  const options = await candidates(input.strategyId);
  const payer = await getFeePayer();

  const existing = await findByKey(input.userId, input.idempotencyKey);
  if (existing) return existing;

  // One money movement per user at a time: the balance check and the new row happen under the same lock
  // withdrawals use, and anything still on its way counts as spent.
  const row = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.userId}))`);
    const again = await tx.query.investments.findFirst({
      where: and(eq(investments.userId, input.userId), eq(investments.idempotencyKey, input.idempotencyKey)),
    });
    if (again) return again;

    const recent = sql`now() - interval '2 minutes'`;
    const [buying] = await tx
      .select({ units: sql<string>`coalesce(sum(${investments.amountUnits}), 0)` })
      .from(investments)
      .where(and(eq(investments.userId, input.userId), inArray(investments.status, ['pending', 'sent']), gt(investments.createdAt, recent)));
    const [sending] = await tx
      .select({ units: sql<string>`coalesce(sum(${withdrawals.amountUnits}), 0)` })
      .from(withdrawals)
      .where(and(eq(withdrawals.userId, input.userId), inArray(withdrawals.status, ['pending', 'sent']), gt(withdrawals.createdAt, recent)));
    const available = (await usdcBalanceUnits(input.walletAddress)) - BigInt(buying?.units ?? 0) - BigInt(sending?.units ?? 0);
    if (amountUnits > available) {
      const left = Number(unitsToUsd(available > 0n ? available : 0n, USDC_DECIMALS)).toFixed(2);
      throw new InvestmentError(`You have $${left} in cash`, 400, 'cash');
    }

    const [created] = await tx
      .insert(investments)
      .values({
        userId: input.userId,
        idempotencyKey: input.idempotencyKey,
        strategyId: input.strategyId,
        amountUnits,
        walletAddress: input.walletAddress,
        planPaymentId: input.planPaymentId ?? null,
      })
      .returning();
    return created!;
  });
  if (row.status !== 'pending' || row.txHash) return row;

  try {
    const best = await bestQuote(options, amountUnits, input.walletAddress, payer.address);
    await update(row.id, {
      tokenId: best.candidate.tokenId,
      issuerId: best.candidate.issuerId,
      outputMint: best.candidate.mint,
      outputDecimals: best.quote.outputDecimals,
      quotedUnits: BigInt(best.quote.route.outAmount),
    });

    const { transaction: unsigned, lastValidBlockHeight } = await buildSwap(best.quote, payer.address);
    await checkBuy(best.quote, input.walletAddress, best.candidate.mint);
    await simulate(unsigned);

    const signedByUser = await privy.wallets().solana().signTransaction(input.walletId, {
      transaction: unsigned,
      authorization_context: { authorization_private_keys: [env.PRIVY_AUTH_PRIVATE_KEY] },
    });
    const decoded = getTransactionDecoder().decode(getBase64Encoder().encode(signedByUser.signed_transaction));
    const signed = await partiallySignTransaction([payer.keyPair], decoded);
    const wire = getBase64EncodedWireTransaction(signed);
    const hash = await rpc.sendTransaction(wire, { encoding: 'base64', skipPreflight: true, maxRetries: 0n }).send();

    const sent = await update(row.id, { status: 'sent', txHash: hash, signedTx: wire, lastValidHeight: lastValidBlockHeight });
    return await waitForConfirmation(sent);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('investment failed', row.id, message);
    return update(row.id, { status: 'failed', error: message.slice(0, 500) });
  }
}

/**
 * Everything a buy does before signing (quote, build, check, simulate), for any wallet and fee payer.
 * Used by `npm run buy:dry-run` to test against mainnet without money.
 */
export async function dryRunBuy(strategyId: string, amount: string, user: string, payer: string) {
  const best = await bestQuote(await candidates(strategyId), parseAmount(amount), user, payer);
  const unsigned = await buildBuy(best.quote, address(payer));
  await checkBuy(best.quote, user, best.candidate.mint);
  await simulate(unsigned);
  return { tokenId: best.candidate.tokenId, units: best.units, others: best.others, bytes: getBase64Encoder().encode(unsigned).length };
}

/**
 * Quotes each candidate (one at a time: Titan's sandbox allows 1 request a second) and keeps the one giving the
 * most of the asset: tokens × multiplier (shares, or troy ounces for gold).
 */
async function bestQuote(options: Candidate[], amount: bigint, user: string, payer: string) {
  let best: { candidate: Candidate; quote: TitanQuote; units: number } | undefined;
  const others: string[] = [];
  for (const [i, candidate] of options.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    try {
      const quote = await titanQuote({ inputMint: USDC_MINT, outputMint: candidate.mint, amount, user, payer, slippageBps: SLIPPAGE_BPS });
      const units = (quote.route.outAmount / 10 ** quote.outputDecimals) * candidate.multiplier;
      others.push(`${candidate.tokenId} ${units}`);
      if (!best || units > best.units) best = { candidate, quote, units };
    } catch (e) {
      others.push(`${candidate.tokenId} failed: ${e instanceof Error ? e.message : e}`);
      if (!(e instanceof TitanError)) throw e;
    }
  }
  if (!best) throw new Error(`No quote. ${others.join('; ')}`);
  return { ...best, others };
}

/** Titan's instructions plus a compute budget, with our fee payer, compressed with the route's lookup tables. */
export async function buildBuy(quote: TitanQuote, payer: Address) {
  return (await buildSwap(quote, payer)).transaction;
}

/** The swap transaction, unsigned, and the block height after which it can no longer land. */
export async function buildSwap(quote: TitanQuote, payer: Address) {
  const toRole = (a: { s: boolean; w: boolean }) =>
    a.s ? (a.w ? AccountRole.WRITABLE_SIGNER : AccountRole.READONLY_SIGNER) : a.w ? AccountRole.WRITABLE : AccountRole.READONLY;
  const titan: Instruction[] = quote.route.instructions.map((ix) => ({
    programAddress: address(ix.p),
    accounts: ix.a.map((a) => ({ address: address(a.p), role: toRole(a) })),
    data: getBase64Encoder().encode(ix.d),
  }));
  const hasBudget = quote.route.instructions.some((ix) => ix.p === PROGRAMS.computeBudget);
  const budget = hasBudget
    ? []
    : [
        getSetComputeUnitLimitInstruction({ units: quote.route.computeUnitsSafe ?? 400_000 }),
        getSetComputeUnitPriceInstruction({ microLamports: PRIORITY_MICRO_LAMPORTS }),
      ];

  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const tables = Object.fromEntries(
    Object.entries(quote.lookupTables).map(([table, addresses]) => [address(table), addresses.map((a) => address(a))]),
  );
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions([...budget, ...titan], m),
    (m) => compressTransactionMessageUsingAddressLookupTables(m, tables),
  );
  return { transaction: getBase64EncodedWireTransaction(compileTransaction(message)), lastValidBlockHeight: blockhash.lastValidBlockHeight };
}

/**
 * Before the user's wallet signs: only Titan and the compute budget are called, the only signers are the
 * user and our fee payer, and the user's own token account for what they buy receives the output.
 * (The signer policy enforces the program list too; this also catches a route paying out elsewhere.)
 */
export async function checkBuy(quote: TitanQuote, user: string, mint: string) {
  const programs = new Set(quote.route.instructions.map((ix) => ix.p));
  for (const p of programs) if (p !== TITAN_PROGRAM && p !== PROGRAMS.computeBudget) throw new Error(`Unexpected program ${p}`);

  const { value: mintAccount } = await rpc.getAccountInfo(address(mint), { encoding: 'base64' }).send();
  if (!mintAccount) throw new Error('Mint not found');
  const [userAccount] = await findAssociatedTokenPda({
    owner: address(user),
    mint: address(mint),
    tokenProgram: mintAccount.owner,
  });
  const accounts = quote.route.instructions.flatMap((ix) => ix.a);
  if (!accounts.some((a) => a.p === userAccount && a.w)) throw new Error('Route does not pay the user’s token account');
}

export async function simulate(transaction: Base64EncodedWireTransaction) {
  const { value } = await rpc
    .simulateTransaction(transaction, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true })
    .send();
  if (value.err) {
    const logs = (value.logs ?? []).slice(-6).join(' | ');
    throw new Error(`Simulation failed: ${JSON.stringify(value.err)} ${logs}`.slice(0, 500));
  }
}

/** The user's investment; refreshes its status from the chain if it's still on its way. */
/** Settles every buy left 'sent' (the app closed, or the request ended before it landed). Run by the scheduler. */
export async function settleSentInvestments() {
  for (const row of await db.select().from(investments).where(eq(investments.status, 'sent'))) {
    await checkStatus(row).catch((e) => console.error('[investments] settle failed', row.id, e instanceof Error ? e.message : e));
  }
}

export async function getInvestment(userId: string, id: string): Promise<Row | null> {
  const row = await db.query.investments.findFirst({ where: and(eq(investments.id, id), eq(investments.userId, userId)) });
  if (!row) return null;
  return row.status === 'sent' ? checkStatus(row) : row;
}

/**
 * Re-sends and polls every 2 s until it lands, fails, or its blockhash expires (~60-90 s); leaves it 'sent' if
 * still undecided (GET /investments/:id and the scheduler's sweep carry on).
 */
async function waitForConfirmation(row: Row): Promise<Row> {
  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const next = await checkStatus(row);
    if (next.status !== 'sent') return next;
  }
  return row;
}

/**
 * Looks a sent buy up on the chain. Not seen yet: re-sends it while its blockhash is valid; once that has expired
 * (it never landed, and now never can) marks it failed, so no money moved and it doesn't show as invested.
 */
async function checkStatus(row: Row): Promise<Row> {
  if (!row.txHash) return row;
  const { value } = await rpc.getSignatureStatuses([row.txHash as Signature], { searchTransactionHistory: true }).send();
  const s = value[0];
  if (!s) {
    const height = await rpc.getBlockHeight({ commitment: 'confirmed' }).send();
    // Older rows kept no height: give them 3 minutes, far past any blockhash's life.
    const expired = row.lastValidHeight != null ? height > row.lastValidHeight : Date.now() - row.updatedAt.getTime() > 180_000;
    if (!expired) {
      if (row.signedTx) {
        await rpc
          .sendTransaction(row.signedTx as Base64EncodedWireTransaction, { encoding: 'base64', skipPreflight: true, maxRetries: 0n })
          .send()
          .catch(() => undefined);
      }
      return row;
    }
    // One last look: it may have landed in the final blocks.
    const { value: last } = await rpc.getSignatureStatuses([row.txHash as Signature], { searchTransactionHistory: true }).send();
    if (!last[0]) return update(row.id, { status: 'failed', error: 'network: the transaction expired before it landed' });
    return checkStatus(row);
  }
  if (s.err) return update(row.id, { status: 'failed', error: JSON.stringify(s.err, (_, v) => (typeof v === 'bigint' ? String(v) : v)) });
  if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') {
    return update(row.id, { status: 'confirmed', receivedUnits: await received(row) });
  }
  return row;
}

/** Tokens that arrived in the user's account, from the transaction's token balances. */
async function received(row: Row): Promise<bigint | null> {
  if (!row.txHash || !row.outputMint) return null;
  const tx = await rpc
    .getTransaction(row.txHash as Signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' })
    .send();
  const meta = tx?.meta;
  if (!meta) return null;
  const mine = (b: { owner?: string; mint: string }) => b.owner === row.walletAddress && b.mint === row.outputMint;
  const post = meta.postTokenBalances?.find(mine);
  const pre = meta.preTokenBalances?.find(mine);
  if (!post) return null;
  return BigInt(post.uiTokenAmount.amount) - BigInt(pre?.uiTokenAmount.amount ?? '0');
}

export async function findByKey(userId: string, key: string) {
  return db.query.investments.findFirst({ where: and(eq(investments.userId, userId), eq(investments.idempotencyKey, key)) });
}

async function update(
  id: string,
  set: Partial<
    Pick<
      Row,
      | 'status'
      | 'txHash'
      | 'error'
      | 'tokenId'
      | 'issuerId'
      | 'outputMint'
      | 'outputDecimals'
      | 'quotedUnits'
      | 'receivedUnits'
      | 'signedTx'
      | 'lastValidHeight'
    >
  >,
): Promise<Row> {
  const [row] = await db
    .update(investments)
    .set({ ...set, updatedAt: new Date() })
    .where(eq(investments.id, id))
    .returning();
  return row!;
}
