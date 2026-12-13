import { address } from '@solana/kit';

import type { BalanceResponse } from '../../shared/api';
import { rpc, USDC_DECIMALS, USDC_MINT } from './solana';

/**
 * A wallet's cash in dollars: the USDC in it, read from the chain (Helius RPC), at $1. Never stored: the chain is the
 * source of truth, and reading it directly means a sale or deposit shows at once (CoinGecko's wallet balances lagged
 * about a minute). Fund holdings come from our own records (GET /balance adds them).
 */
export async function getBalance(walletAddress: string): Promise<BalanceResponse> {
  return fromChain(walletAddress);
}

/** Live USDC in the wallet, in base units (6 decimals). Used for the withdrawal limit. */
export async function usdcBalanceUnits(walletAddress: string): Promise<bigint> {
  const { value } = await rpc
    .getTokenAccountsByOwner(address(walletAddress), { mint: USDC_MINT }, { encoding: 'jsonParsed', commitment: 'confirmed' })
    .send();
  return value.reduce((sum, a) => sum + BigInt(a.account.data.parsed.info.tokenAmount.amount), 0n);
}

async function fromChain(walletAddress: string): Promise<BalanceResponse> {
  const cash = unitsToUsd(await usdcBalanceUnits(walletAddress), USDC_DECIMALS);
  return { totalUsd: cash, cash: { usd: cash }, holdings: [], source: 'chain', asOf: new Date().toISOString() };
}

/** Base units to a dollar string, exact: 18750000 with 6 decimals → "18.75". */
export function unitsToUsd(units: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const frac = (units % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${units / base}.${frac}` : `${units / base}`;
}
