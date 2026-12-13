import { address, type Signature } from '@solana/kit';
import { findAssociatedTokenPda, TOKEN_PROGRAM_ADDRESS } from '@solana-program/token';
import { eq, inArray } from 'drizzle-orm';

import { db } from './db';
import { deposits, depositSync, saleLegs } from './db/schema';
import { rpc, USDC_MINT } from './solana';

/** Look at the chain at most this often per user. */
const MIN_GAP_MS = 30_000;
/** Signatures read per sync; older history beyond this on a first sync is not looked at. */
const PAGE = 100;

/**
 * Finds new USDC deposits for a user by reading their USDC account's transactions since the last sync. A transaction
 * that raised the wallet's USDC is a deposit (buys and withdrawals only lower it). Cheap when nothing is new.
 */
export async function syncDeposits(userId: string, walletAddress: string) {
  const state = await db.query.depositSync.findFirst({ where: eq(depositSync.userId, userId) });
  const sameWallet = state?.walletAddress === walletAddress;
  if (sameWallet && Date.now() - state.syncedAt.getTime() < MIN_GAP_MS) return;

  const [ata] = await findAssociatedTokenPda({ owner: address(walletAddress), mint: USDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const until = sameWallet && state.lastSignature ? (state.lastSignature as Signature) : undefined;
  const sigs = await rpc.getSignaturesForAddress(ata, { limit: PAGE, until, commitment: 'confirmed' }).send();

  // Our own sales also bring USDC in: those are "Sold" in Activity, not money added.
  const ours = sigs.length
    ? new Set(
        (await db.select({ h: saleLegs.txHash }).from(saleLegs).where(inArray(saleLegs.txHash, sigs.map((s) => s.signature)))).map((r) => r.h),
      )
    : new Set<string | null>();
  for (const s of [...sigs].reverse()) {
    if (s.err || ours.has(s.signature)) continue;
    const tx = await rpc.getTransaction(s.signature, { encoding: 'json', maxSupportedTransactionVersion: 0, commitment: 'confirmed' }).send();
    const meta = tx?.meta;
    if (!meta || meta.err) continue;
    const mine = (b: { owner?: string; mint: string }) => b.owner === walletAddress && b.mint === USDC_MINT;
    const post = BigInt(meta.postTokenBalances?.find(mine)?.uiTokenAmount.amount ?? '0');
    const pre = BigInt(meta.preTokenBalances?.find(mine)?.uiTokenAmount.amount ?? '0');
    if (post <= pre) continue;
    const at = new Date(Number(tx.blockTime ?? s.blockTime ?? BigInt(Math.floor(Date.now() / 1000))) * 1000);
    await db.insert(deposits).values({ userId, signature: s.signature, amountUnits: post - pre, at }).onConflictDoNothing();
  }

  const lastSignature = sigs[0]?.signature ?? (sameWallet ? state.lastSignature : null);
  await db
    .insert(depositSync)
    .values({ userId, walletAddress, lastSignature, syncedAt: new Date() })
    .onConflictDoUpdate({ target: depositSync.userId, set: { walletAddress, lastSignature, syncedAt: new Date() } });
}
