import {
  address,
  getBase64EncodedWireTransaction,
  getBase64Encoder,
  getTransactionDecoder,
  partiallySignTransaction,
  type Signature,
} from '@solana/kit';
import { and, eq, sql } from 'drizzle-orm';

import type { SaleQuoteResponse, SaleResponse } from '../../shared/api';
import { unitsToUsd } from './balance';
import { db } from './db';
import { saleLegs, sales } from './db/schema';
import { env } from './env';
import { lotValue, positions, type Lot, type Position } from './holdings';
import { buildBuy, buildSwap, checkBuy, getFeePayer, simulate, SLIPPAGE_BPS } from './investments';
import { privy } from './privy';
import { rpc, USDC_DECIMALS, USDC_MINT, usdcUnits } from './solana';
import { titanQuote, TitanError } from './titan';

/**
 * Sell (DESIGN.md §6.8): part or all of a fund back to cash, the USDC in the user's own wallet. The mirror of a
 * buy: Titan swaps each token the user holds in the fund for USDC, the user's wallet signs through our signer
 * (same policy: Titan and the compute budget only), our fee payer co-signs and pays the network fee.
 *
 * A fund bought from several issuers is sold from each in proportion (one swap each), so the mix stays the same.
 * "All" sells every token we bought, leaving nothing behind.
 */
export const MIN_SELL_USD = 1;

export class SaleError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message);
  }
}

type Sale = typeof sales.$inferSelect;
type Leg = typeof saleLegs.$inferSelect;
type Reason = NonNullable<Sale['reason']>;

/** Sorts a failure into the four lines the user can see. */
export function reasonOf(error: string, titan = false): Reason {
  if (/slippage|0x1771|6001|exceed|minimum out|min_out|too little/i.test(error)) return 'price';
  if (titan || /no route|no quote|liquidity|insufficient.*(reserve|output)/i.test(error)) return 'liquidity';
  if (/blockhash|timed? ?out|timeout|fetch failed|ECONN|429|50[234]|network|rate limit/i.test(error)) return 'network';
  return 'other';
}

/** The swaps a sale of `amountUnits` (or everything) is made of: each lot in proportion, plus its share of the cost. */
function planLegs(p: Position, amountUnits: bigint | 'all') {
  const total = p.value;
  if (total <= 0) throw new SaleError('Nothing to sell here', 409);
  const fraction = amountUnits === 'all' ? 1 : Math.min(1, Number(amountUnits) / 10 ** USDC_DECIMALS / total);
  let costLeft = (p.putInUnits * BigInt(Math.round(fraction * 1e9))) / 1_000_000_000n;
  if (amountUnits === 'all') costLeft = p.putInUnits;
  const legs: { lot: Lot; inUnits: bigint; costUnits: bigint }[] = [];
  p.lots.forEach((lot, i) => {
    const share = lotValue(lot, p.price) / total;
    const inUnits = amountUnits === 'all' ? lot.units : (lot.units * BigInt(Math.round(fraction * 1e9))) / 1_000_000_000n;
    // A sliver of a second issuer isn't worth a swap of its own (it would fail anyway).
    if (inUnits <= 0n || (amountUnits !== 'all' && lotValue({ ...lot, units: inUnits }, p.price) < 0.05)) return;
    const last = i === p.lots.length - 1;
    const costUnits = last ? costLeft : (p.putInUnits * BigInt(Math.round(fraction * share * 1e9))) / 1_000_000_000n;
    costLeft -= costUnits;
    legs.push({ lot, inUnits, costUnits: costUnits < 0n ? 0n : costUnits });
  });
  if (!legs.length) throw new SaleError(`Sell at least $${MIN_SELL_USD}`);
  return legs;
}

function parseRequest(p: Position, amount: string | undefined, all: boolean): bigint | 'all' {
  if (all) return 'all';
  if (!amount || !/^\d{1,7}(\.\d{1,2})?$/.test(amount)) throw new SaleError('Enter an amount in dollars');
  const units = usdcUnits(amount);
  if (units < usdcUnits(MIN_SELL_USD)) throw new SaleError(`Min $${MIN_SELL_USD}`);
  // Half a cent of rounding: asking for the value shown sells everything.
  const max = usdcUnits(p.value.toFixed(2));
  if (units > max + 5_000n) throw new SaleError(`Max $${p.value.toFixed(2)}`);
  return units >= max ? 'all' : units;
}

/** Tokens of `mint` in the wallet, so a sale never tries to sell more than is there. */
async function onChain(wallet: string, mint: string): Promise<bigint> {
  const { value } = await rpc
    .getTokenAccountsByOwner(address(wallet), { mint: address(mint) }, { encoding: 'jsonParsed', commitment: 'confirmed' })
    .send();
  return value.reduce((sum, a) => sum + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n);
}

async function position(userId: string, strategyId: string, reserve: boolean) {
  const [p] = await positions(userId, { strategyId, reserveSelling: reserve });
  if (!p) throw new SaleError('Nothing to sell here', 409);
  return p;
}

/** For the review screen: what the user would get now, Titan's quote summed over the swaps. */
export async function quoteSale(input: { userId: string; walletAddress: string; strategyId: string; amount?: string; all?: boolean }): Promise<SaleQuoteResponse> {
  if (env.SOLANA_CLUSTER !== 'mainnet-beta') throw new SaleError('Selling works on mainnet only', 409);
  const p = await position(input.userId, input.strategyId, true);
  const request = parseRequest(p, input.amount, !!input.all);
  const legs = planLegs(p, request);
  const payer = await getFeePayer();
  let out = 0n;
  for (const [i, leg] of legs.entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    const units = minBig(leg.inUnits, await onChain(input.walletAddress, leg.lot.mint));
    try {
      const q = await titanQuote({ inputMint: leg.lot.mint, outputMint: USDC_MINT, amount: units, user: input.walletAddress, payer: payer.address, slippageBps: SLIPPAGE_BPS, simulate: false });
      out += BigInt(q.route.outAmount);
    } catch (e) {
      if (e instanceof TitanError) throw new SaleError('Not enough buyers now. Try a smaller amount.', 409);
      throw e;
    }
  }
  const shares = legs.reduce((a, l) => a + (Number(l.inUnits) / 10 ** l.lot.decimals) * l.lot.multiplier, 0);
  const amountUsd = request === 'all' ? p.value : Number(request) / 10 ** USDC_DECIMALS;
  return {
    amountUsd: amountUsd.toFixed(2),
    getUsd: unitsToUsd(out, USDC_DECIMALS),
    shares: shares.toString(),
    priceUsd: p.price != null ? p.price.toFixed(2) : null,
    leftUsd: Math.max(0, p.value - amountUsd).toFixed(2),
    all: request === 'all',
  };
}

const minBig = (a: bigint, b: bigint) => (a < b ? a : b);

/**
 * Sells part or all of a fund. Safe to call again with the same idempotency key. Waits for the swaps to land
 * (up to ~30 s each); a swap still on its way leaves the sale 'sent' (GET /sales/:id checks again).
 */
export async function createSale(input: {
  userId: string;
  walletId: string;
  walletAddress: string;
  strategyId: string;
  amount?: string;
  all?: boolean;
  idempotencyKey: string;
}): Promise<Sale> {
  if (env.SOLANA_CLUSTER !== 'mainnet-beta') throw new SaleError('Selling works on mainnet only', 409);
  const payer = await getFeePayer();
  const existing = await db.query.sales.findFirst({ where: and(eq(sales.userId, input.userId), eq(sales.idempotencyKey, input.idempotencyKey)) });
  if (existing) return existing;

  // Same per-user lock as buys and withdrawals; tokens of sales still on their way count as already sold.
  const sale = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${input.userId}))`);
    const again = await tx.query.sales.findFirst({ where: and(eq(sales.userId, input.userId), eq(sales.idempotencyKey, input.idempotencyKey)) });
    if (again) return again;
    const p = await position(input.userId, input.strategyId, true);
    const request = parseRequest(p, input.amount, !!input.all);
    const legs = planLegs(p, request);
    const [created] = await tx
      .insert(sales)
      .values({
        userId: input.userId,
        idempotencyKey: input.idempotencyKey,
        strategyId: input.strategyId,
        walletAddress: input.walletAddress,
        amountUnits: request === 'all' ? usdcUnits(p.value.toFixed(2)) : request,
        all: request === 'all',
      })
      .returning();
    await tx.insert(saleLegs).values(
      legs.map((l) => ({ saleId: created!.id, tokenId: l.lot.tokenId, mint: l.lot.mint, inUnits: l.inUnits, costUnits: l.costUnits })),
    );
    return created!;
  });
  if (sale.status !== 'pending') return sale;

  const legs = await db.select().from(saleLegs).where(eq(saleLegs.saleId, sale.id));
  for (const [i, leg] of legs.entries()) {
    if (leg.status !== 'pending' || leg.txHash) continue;
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    await sellLeg(leg, input.walletId, input.walletAddress, payer);
  }
  return settle(sale.id);
}

async function sellLeg(leg: Leg, walletId: string, wallet: string, payer: Awaited<ReturnType<typeof getFeePayer>>) {
  let titan = false;
  try {
    const held = await onChain(wallet, leg.mint);
    const units = minBig(leg.inUnits, held);
    if (units <= 0n) throw new Error('No tokens in the wallet to sell');
    if (units !== leg.inUnits) await updateLeg(leg.id, { inUnits: units });

    titan = true;
    const quote = await titanQuote({ inputMint: leg.mint, outputMint: USDC_MINT, amount: units, user: wallet, payer: payer.address, slippageBps: SLIPPAGE_BPS });
    titan = false;
    await updateLeg(leg.id, { quotedUnits: BigInt(quote.route.outAmount) });
    const { transaction: unsigned, lastValidBlockHeight } = await buildSwap(quote, payer.address);
    // Only Titan and the compute budget, and the USDC lands in the user's own USDC account.
    await checkBuy(quote, wallet, USDC_MINT);
    await simulate(unsigned);

    const signedByUser = await privy.wallets().solana().signTransaction(walletId, {
      transaction: unsigned,
      authorization_context: { authorization_private_keys: [env.PRIVY_AUTH_PRIVATE_KEY] },
    });
    const decoded = getTransactionDecoder().decode(getBase64Encoder().encode(signedByUser.signed_transaction));
    const signed = await partiallySignTransaction([payer.keyPair], decoded);
    const wire = getBase64EncodedWireTransaction(signed);
    const hash = await rpc.sendTransaction(wire, { encoding: 'base64', skipPreflight: true, maxRetries: 0n }).send();
    await updateLeg(leg.id, { status: 'sent', txHash: hash, signedTx: wire, lastValidHeight: lastValidBlockHeight });
    // Re-send every 2 s until it lands or can't any more (~60-90 s); a later GET /sales/:id carries on from here.
    const sent: Leg = { ...leg, txHash: hash, status: 'sent', signedTx: wire, lastValidHeight: lastValidBlockHeight };
    for (let i = 0; i < 45; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      if ((await checkLeg(sent)) !== 'sent') return;
    }
  } catch (e) {
    const message = (e instanceof Error ? e.message : String(e)).slice(0, 500);
    console.error('sale leg failed', leg.id, message);
    await updateLeg(leg.id, { status: 'failed', error: (titan || e instanceof TitanError ? 'titan: ' : '') + message });
  }
}

/**
 * Looks a sent swap up on the chain; records the USDC it brought in once it lands. Not seen yet: re-sends it while
 * its blockhash is valid, and once that has expired (it never landed, and now never can) marks it failed.
 */
async function checkLeg(leg: Leg): Promise<Leg['status']> {
  if (!leg.txHash) return leg.status;
  const { value } = await rpc.getSignatureStatuses([leg.txHash as Signature], { searchTransactionHistory: true }).send();
  const s = value[0];
  if (!s) {
    const height = await rpc.getBlockHeight({ commitment: 'confirmed' }).send();
    // Older legs kept no height: give them 3 minutes, far past any blockhash's life.
    const expired = leg.lastValidHeight != null ? height > leg.lastValidHeight : Date.now() - leg.updatedAt.getTime() > 180_000;
    if (!expired) {
      if (leg.signedTx) {
        await rpc
          .sendTransaction(leg.signedTx as Parameters<typeof rpc.sendTransaction>[0], { encoding: 'base64', skipPreflight: true, maxRetries: 0n })
          .send()
          .catch(() => undefined);
      }
      return 'sent';
    }
    // One last look: it may have landed in the final blocks.
    const { value: last } = await rpc.getSignatureStatuses([leg.txHash as Signature], { searchTransactionHistory: true }).send();
    if (!last[0]) {
      await updateLeg(leg.id, { status: 'failed', error: 'network: the transaction expired before it landed' });
      return 'failed';
    }
    return checkLeg(leg);
  }
  if (s.err) {
    await updateLeg(leg.id, { status: 'failed', error: JSON.stringify(s.err, (_, v) => (typeof v === 'bigint' ? String(v) : v)).slice(0, 500) });
    return 'failed';
  }
  if (s.confirmationStatus !== 'confirmed' && s.confirmationStatus !== 'finalized') return 'sent';
  const tx = await rpc.getTransaction(leg.txHash as Signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }).send();
  const [sale] = await db.select({ wallet: sales.walletAddress }).from(sales).where(eq(sales.id, leg.saleId));
  const mine = (b: { owner?: string; mint: string }) => b.owner === sale?.wallet && b.mint === USDC_MINT;
  const post = BigInt(tx?.meta?.postTokenBalances?.find(mine)?.uiTokenAmount.amount ?? '0');
  const pre = BigInt(tx?.meta?.preTokenBalances?.find(mine)?.uiTokenAmount.amount ?? '0');
  await updateLeg(leg.id, { status: 'confirmed', receivedUnits: post - pre });
  return 'confirmed';
}

/** The sale's status from its swaps: sold if any landed (the rest failed), still on its way, or failed. */
async function settle(saleId: string): Promise<Sale> {
  const legs = await db.select().from(saleLegs).where(eq(saleLegs.saleId, saleId));
  const done = legs.filter((l) => l.status === 'confirmed');
  const failed = legs.filter((l) => l.status === 'failed');
  const status: Sale['status'] = legs.some((l) => l.status === 'sent' || l.status === 'pending') ? 'sent' : done.length ? 'confirmed' : 'failed';
  const firstError = failed[0]?.error ?? null;
  const [row] = await db
    .update(sales)
    .set({
      status,
      receivedUnits: done.length ? done.reduce((a, l) => a + (l.receivedUnits ?? 0n), 0n) : null,
      reason: status === 'failed' ? reasonOf(firstError ?? '', firstError?.startsWith('titan: ')) : null,
      error: firstError,
      updatedAt: new Date(),
    })
    .where(eq(sales.id, saleId))
    .returning();
  return row!;
}

/** Settles every sale left 'sent' (the app closed before it landed). Run by the scheduler. */
export async function settleSentSales() {
  for (const sale of await db.select().from(sales).where(eq(sales.status, 'sent'))) {
    await getSale(sale.userId, sale.id).catch((e) => console.error('[sales] settle failed', sale.id, e instanceof Error ? e.message : e));
  }
}

/** The user's sale; checks swaps still on their way first. */
export async function getSale(userId: string, id: string): Promise<Sale | null> {
  const sale = await db.query.sales.findFirst({ where: and(eq(sales.id, id), eq(sales.userId, userId)) });
  if (!sale) return null;
  if (sale.status !== 'sent') return sale;
  for (const leg of await db.select().from(saleLegs).where(eq(saleLegs.saleId, id))) if (leg.status === 'sent') await checkLeg(leg);
  return settle(id);
}

export async function toSaleResponse(s: Sale): Promise<SaleResponse> {
  const [leg] = await db
    .select({ txHash: saleLegs.txHash })
    .from(saleLegs)
    .where(and(eq(saleLegs.saleId, s.id), eq(saleLegs.status, 'confirmed')))
    .limit(1);
  return {
    id: s.id,
    strategyId: s.strategyId,
    status: s.status,
    amountUsd: unitsToUsd(s.amountUnits, USDC_DECIMALS),
    receivedUsd: s.receivedUnits != null ? unitsToUsd(s.receivedUnits, USDC_DECIMALS) : null,
    txHash: leg?.txHash ?? null,
    reason: s.reason,
    cluster: env.SOLANA_CLUSTER,
    createdAt: s.createdAt.toISOString(),
  };
}

async function updateLeg(
  id: string,
  set: Partial<Pick<Leg, 'status' | 'txHash' | 'error' | 'inUnits' | 'quotedUnits' | 'receivedUnits' | 'signedTx' | 'lastValidHeight'>>,
) {
  await db.update(saleLegs).set({ ...set, updatedAt: new Date() }).where(eq(saleLegs.id, id));
}

/**
 * Everything a sale does before signing (plan, quote, build, check, simulate) for a user's real holdings, so it can
 * be tested on mainnet without moving money. Nothing is written.
 */
export async function dryRunSale(userId: string, wallet: string, strategyId: string, amount: string) {
  const p = await position(userId, strategyId, true);
  const request = parseRequest(p, amount === 'all' ? undefined : amount, amount === 'all');
  const payer = await getFeePayer();
  const out: string[] = [];
  for (const [i, leg] of planLegs(p, request).entries()) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    const units = minBig(leg.inUnits, await onChain(wallet, leg.lot.mint));
    const quote = await titanQuote({ inputMint: leg.lot.mint, outputMint: USDC_MINT, amount: units, user: wallet, payer: payer.address, slippageBps: SLIPPAGE_BPS });
    const unsigned = await buildBuy(quote, payer.address);
    await checkBuy(quote, wallet, USDC_MINT);
    await simulate(unsigned);
    out.push(`${leg.lot.tokenId}: ${units} units → ~$${unitsToUsd(BigInt(quote.route.outAmount), USDC_DECIMALS)} (cost share $${unitsToUsd(leg.costUnits, USDC_DECIMALS)}), simulation passed`);
  }
  return { value: p.value.toFixed(2), putIn: unitsToUsd(p.putInUnits, USDC_DECIMALS), legs: out };
}
