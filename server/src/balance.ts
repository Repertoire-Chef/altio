import { address } from '@solana/kit';

import type { BalanceResponse } from '../../shared/api';
import { coingeckoWalletBalances } from './coingecko';
import { env } from './env';
import { rpc, USDC_DECIMALS, USDC_MINT } from './solana';

/**
 * A wallet's money in dollars. Balances are never stored: the chain is the source of truth.
 *
 * - devnet: amounts read from the chain (Helius RPC). USDC counts as $1.
 * - mainnet: CoinGecko's wallet balances, one call for every token with its dollar value.
 *
 * Only USDC (cash) and our own fund tokens count; anything else in the wallet is ignored.
 * The withdrawal limit never uses this: it reads the chain right before sending.
 */
export async function getBalance(walletAddress: string): Promise<BalanceResponse> {
  return env.SOLANA_CLUSTER === 'mainnet-beta' ? fromCoingecko(walletAddress) : fromChain(walletAddress);
}

/** Our fund tokens by mint, for this cluster. Filled in with SIPs. */
const FUND_TOKENS: Record<string, { assetId: string; name: string }> = {};

/** Live USDC in the wallet, in base units (6 decimals). Used for the withdrawal limit. */
export async function usdcBalanceUnits(walletAddress: string): Promise<bigint> {
  const { value } = await rpc
    .getTokenAccountsByOwner(address(walletAddress), { mint: USDC_MINT }, { encoding: 'jsonParsed', commitment: 'confirmed' })
    .send();
  return value.reduce((sum, a) => sum + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n);
}

async function fromChain(walletAddress: string): Promise<BalanceResponse> {
  const cash = unitsToUsd(await usdcBalanceUnits(walletAddress), USDC_DECIMALS);
  // Fund tokens get read and priced here once SIPs exist.
  return { totalUsd: cash, cash: { usd: cash }, holdings: [], source: 'chain', asOf: new Date().toISOString() };
}

async function fromCoingecko(walletAddress: string): Promise<BalanceResponse> {
  const { balances, asOf } = await coingeckoWalletBalances(walletAddress);
  // Cash is USDC at $1 (not its market price), so $18.75 deposited shows as $18.75.
  const usdc = balances.find((b) => b.address === USDC_MINT);
  const cash = usdc ? unitsToUsd(BigInt(usdc.balance_raw), usdc.decimals) : '0';
  const holdings = balances.flatMap((b) => {
    const fund = FUND_TOKENS[b.address];
    return fund ? [{ ...fund, usd: b.value_usd ?? '0' }] : [];
  });
  const total = holdings.reduce((sum, h) => sum + Number(h.usd), Number(cash));
  return { totalUsd: total.toFixed(2), cash: { usd: cash }, holdings, source: 'coingecko', asOf };
}

/** Base units to a dollar string, exact: 18750000 with 6 decimals → "18.75". */
export function unitsToUsd(units: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const frac = (units % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${units / base}.${frac}` : `${units / base}`;
}
