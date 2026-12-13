import { address } from '@solana/kit';
import { and, eq, inArray, notInArray } from 'drizzle-orm';

import { coingeckoRwaMarkets, coingeckoRwaTokens } from '../coingecko';
import { db } from '../db';
import { rwaIssuers, rwaTokens } from '../db/schema';
import { mainnet, PROGRAMS, usdcUnits } from '../solana';
import { TITAN_PROGRAM, titanQuote } from '../titan';
import { CATALOG, ENABLED_ISSUERS } from './catalog';

/**
 * The minimum a token must meet before we buy it. Checked for every token of an enabled issuer when the server
 * starts and every 6 hours; a token that fails is skipped until it passes again.
 *
 * 1. Its issuer is in ENABLED_ISSUERS (a decision made in code: holders, countries, dividends, pauses).
 * 2. It is an SPL Token or Token-2022 mint on Solana.
 * 3. Any wallet can hold and move it: new accounts don't start frozen, no transfer hook, no transfer fee,
 *    not paused, transferable.
 * 4. It is worth what it claims: buying $1,000 through Titan prices one unit of the asset (token × multiplier)
 *    within MAX_PRICE_GAP of CoinGecko's price for the asset. Catches tokens that aren't 1:1 or have broken pools.
 * 5. It can be sold: buying $1,000 and selling it straight back through Titan loses at most MAX_ROUND_TRIP.
 *    $1,000 is the largest single buy we allow, so every holding we create can be sold at that cost or better.
 */
export const CHECK_USD = 1000;
export const MAX_PRICE_GAP = 0.03;
export const MAX_ROUND_TRIP = 0.03;

/** Quotes for the checks are built for this wallet (Titan needs one); nothing is signed or sent. */
const QUOTE_WALLET = '72neGwRAi6QWsFQjy3PkDuYBC5GNCRwC2aUMGcrkoJuP';
/** Titan's sandbox plan allows 1 request a second. */
const TITAN_GAP_MS = 1100;

const rwaIds = () => [...new Set(CATALOG.flatMap((e) => (e.data.type === 'rwa' ? [e.data.rwaId] : [])))];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Finds every Solana token of our assets on CoinGecko, saves tokens and issuers, then checks the tokens of
 * enabled issuers. Returns one line per token for logs.
 */
export async function syncTokens(): Promise<string[]> {
  const ids = rwaIds();
  const found: { rwaId: string; token: Awaited<ReturnType<typeof coingeckoRwaTokens>>[number]; mint: string }[] = [];
  for (const rwaId of ids) {
    for (const token of await coingeckoRwaTokens(rwaId)) {
      const mint = token.platforms.solana;
      if (mint) found.push({ rwaId, token, mint });
    }
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    const issuers = new Map(found.map((f) => [f.token.issuer_details.id, f.token.issuer_details.name]));
    for (const [id, name] of issuers) {
      const row = { id, name, enabled: ENABLED_ISSUERS.includes(id), updatedAt: now };
      await tx.insert(rwaIssuers).values(row).onConflictDoUpdate({ target: rwaIssuers.id, set: row });
    }
    // An issuer taken out of ENABLED_ISSUERS (or no longer listed) is switched off.
    await tx
      .update(rwaIssuers)
      .set({ enabled: false, updatedAt: now })
      .where(notInArray(rwaIssuers.id, ENABLED_ISSUERS));
    for (const f of found) {
      const row = {
        id: f.token.id,
        rwaId: f.rwaId,
        issuerId: f.token.issuer_details.id,
        symbol: f.token.symbol,
        name: f.token.name,
        mint: f.mint,
        active: true,
        updatedAt: now,
      };
      await tx.insert(rwaTokens).values(row).onConflictDoUpdate({ target: rwaTokens.id, set: row });
    }
    if (found.length) {
      await tx
        .update(rwaTokens)
        .set({ active: false, eligible: false, reason: 'No longer listed by CoinGecko', updatedAt: now })
        .where(notInArray(rwaTokens.id, found.map((f) => f.token.id)));
    }
  });

  const prices = await coingeckoRwaMarkets(ids);
  const tokens = await db.select().from(rwaTokens).where(eq(rwaTokens.active, true));
  const lines: string[] = [];
  for (const t of tokens) {
    if (!ENABLED_ISSUERS.includes(t.issuerId)) {
      await db.update(rwaTokens).set({ eligible: false, reason: 'Issuer not enabled', updatedAt: now }).where(eq(rwaTokens.id, t.id));
      continue;
    }
    try {
      const r = await checkToken(t.mint, prices.get(t.rwaId)?.priceUsd ?? null);
      await db
        .update(rwaTokens)
        .set({ ...r, checkedAt: new Date(), updatedAt: new Date() })
        .where(eq(rwaTokens.id, t.id));
      lines.push(`${t.id}: ${r.eligible ? 'eligible' : 'NOT eligible'} (${r.reason})`);
    } catch (e) {
      // A failed check (network, rate limit) leaves the last result as it was.
      lines.push(`${t.id}: check failed, kept as before (${e instanceof Error ? e.message : e})`);
    }
  }
  return lines;
}

type CheckResult = {
  eligible: boolean;
  reason: string;
  decimals: number | null;
  tokenProgram: string | null;
  multiplier: number | null;
};

type ParsedMint = {
  decimals: number;
  extensions?: { extension: string; state?: Record<string, unknown> }[];
};

/** Runs checks 2–5 for one mint. `refPrice` is CoinGecko's price for one unit of the asset. */
async function checkToken(mint: string, refPrice: number | null): Promise<CheckResult> {
  const { value } = await mainnet.rpc.getAccountInfo(address(mint), { encoding: 'jsonParsed' }).send();
  const fail = (reason: string, extra: Partial<CheckResult> = {}): CheckResult => ({
    eligible: false,
    reason,
    decimals: null,
    tokenProgram: null,
    multiplier: null,
    ...extra,
  });
  if (!value) return fail('Mint not found');
  const program = value.owner;
  if (program !== PROGRAMS.token && program !== PROGRAMS.token2022) return fail(`Not a token mint (${program})`);
  const info = (value.data as { parsed?: { info?: ParsedMint } }).parsed?.info;
  if (!info) return fail('Mint not readable');

  const ext = new Map((info.extensions ?? []).map((e) => [e.extension, e.state ?? {}]));
  const base = { decimals: info.decimals, tokenProgram: program, multiplier: multiplierOf(ext.get('scaledUiAmountConfig')) };
  if (ext.get('defaultAccountState')?.accountState === 'frozen') return fail('New holders start frozen (issuer approval needed)', base);
  if (ext.get('transferHook')?.programId) return fail('Has a transfer hook', base);
  if (ext.get('pausableConfig')?.paused) return fail('Paused', base);
  if (ext.has('nonTransferable')) return fail('Not transferable', base);
  if (transferFeeBps(ext.get('transferFeeConfig')) > 0) return fail('Charges a transfer fee', base);
  if (refPrice == null || !(refPrice > 0)) return fail('No reference price on CoinGecko', base);

  // 4. Price: what $1,000 buys, in units of the asset.
  const spend = usdcUnits(CHECK_USD);
  const buy = await titanQuote({ inputMint: mainnet.usdcMint, outputMint: mint, amount: spend, user: QUOTE_WALLET, slippageBps: 100, simulate: false });
  await sleep(TITAN_GAP_MS);
  const units = (buy.route.outAmount / 10 ** info.decimals) * base.multiplier;
  const gap = CHECK_USD / units / refPrice - 1;
  // 5. Selling it straight back.
  const sell = await titanQuote({
    inputMint: mint,
    outputMint: mainnet.usdcMint,
    amount: BigInt(buy.route.outAmount),
    user: QUOTE_WALLET,
    slippageBps: 100,
    simulate: false,
  });
  await sleep(TITAN_GAP_MS);
  const roundTrip = 1 - sell.route.outAmount / Number(spend);
  const onlyTitan = [...buy.route.instructions, ...sell.route.instructions].every(
    (ix) => ix.p === TITAN_PROGRAM || ix.p === PROGRAMS.computeBudget,
  );

  const measured = `price gap ${(gap * 100).toFixed(2)}%, round trip ${(roundTrip * 100).toFixed(2)}% at $${CHECK_USD}`;
  if (!onlyTitan) return fail(`Route uses other programs; ${measured}`, base);
  if (Math.abs(gap) > MAX_PRICE_GAP) return fail(`Price off; ${measured}`, base);
  if (roundTrip > MAX_ROUND_TRIP) return fail(`Too costly to sell; ${measured}`, base);
  return { eligible: true, reason: measured, ...base };
}


/** Token-2022 scaled UI amount: the new multiplier once its effective time has passed, else the current one. */
function multiplierOf(state: Record<string, unknown> | undefined): number {
  if (!state) return 1;
  const current = Number(state.multiplier);
  const next = Number(state.newMultiplier);
  const at = Number(state.newMultiplierEffectiveTimestamp);
  const m = Number.isFinite(next) && Number.isFinite(at) && at * 1000 <= Date.now() ? next : current;
  return Number.isFinite(m) && m > 0 ? m : 1;
}

function transferFeeBps(state: Record<string, unknown> | undefined): number {
  if (!state) return 0;
  const fee = (k: string) => Number((state[k] as { transferFeeBasisPoints?: number } | undefined)?.transferFeeBasisPoints ?? 0);
  return Math.max(fee('olderTransferFee'), fee('newerTransferFee'));
}

/** Tokens a strategy's buy can go to: eligible, still listed, issuer enabled. */
export async function eligibleTokens(rwaId: string) {
  return db
    .select({
      id: rwaTokens.id,
      issuerId: rwaTokens.issuerId,
      mint: rwaTokens.mint,
      decimals: rwaTokens.decimals,
      tokenProgram: rwaTokens.tokenProgram,
      multiplier: rwaTokens.multiplier,
    })
    .from(rwaTokens)
    .innerJoin(rwaIssuers, eq(rwaIssuers.id, rwaTokens.issuerId))
    .where(and(eq(rwaTokens.rwaId, rwaId), eq(rwaTokens.eligible, true), eq(rwaTokens.active, true), eq(rwaIssuers.enabled, true)));
}

/** Mints whose pools count towards each asset's figures (eligible tokens), keyed by RWA id. */
export async function eligibleMintsByRwa(): Promise<Map<string, string[]>> {
  const rows = await db
    .select({ rwaId: rwaTokens.rwaId, mint: rwaTokens.mint })
    .from(rwaTokens)
    .where(and(eq(rwaTokens.eligible, true), eq(rwaTokens.active, true), inArray(rwaTokens.issuerId, ENABLED_ISSUERS)));
  const map = new Map<string, string[]>();
  for (const r of rows) map.set(r.rwaId, [...(map.get(r.rwaId) ?? []), r.mint]);
  return map;
}

const SYNC_MS = 6 * 60 * 60_000;

/** Syncs and checks tokens now, then every 6 hours. */
export function startTokenSync() {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const lines = await syncTokens();
      console.log(`[tokens] checked ${lines.length} token(s):\n  ${lines.join('\n  ')}`);
    } catch (err) {
      console.error('[tokens] sync failed', err);
    } finally {
      running = false;
    }
  };
  void tick();
  return setInterval(tick, SYNC_MS);
}
