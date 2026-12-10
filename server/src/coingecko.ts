import { env } from './env';

/**
 * CoinGecko Pro API (on-chain wallet data). Mainnet only: CoinGecko does not index devnet.
 * Docs: https://docs.coingecko.com/reference/wallet-token-balances
 */
const BASE = 'https://pro-api.coingecko.com/api/v3';

export type CoingeckoBalance = {
  address: string;
  symbol: string;
  decimals: number;
  /** Smallest units, before decimals. */
  balance_raw: string;
  price_usd: string | null;
  value_usd: string | null;
};

type WalletBalancesResponse = {
  data: {
    attributes: {
      balances: CoingeckoBalance[];
      networks: { network: string; last_updated_at: string }[];
    };
  };
};

async function get<T>(path: string): Promise<T> {
  if (!env.COINGECKO_API_KEY) throw new Error('COINGECKO_API_KEY is not set');
  const res = await fetch(`${BASE}${path}`, { headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY, accept: 'application/json' } });
  if (!res.ok) throw new Error(`CoinGecko ${path.split('?')[0]} failed: ${res.status}`);
  return (await res.json()) as T;
}

/** Every token a Solana wallet holds, with dollar values. Pages through all results. */
export async function coingeckoWalletBalances(walletAddress: string) {
  const balances: CoingeckoBalance[] = [];
  let asOf = new Date().toISOString();
  for (let page = 1; page <= 10; page++) {
    const { data } = await get<WalletBalancesResponse>(
      `/onchain/wallets/${encodeURIComponent(walletAddress)}/balances?networks=solana&per_page=100&page=${page}`,
    );
    balances.push(...data.attributes.balances);
    asOf = data.attributes.networks.find((n) => n.network === 'solana')?.last_updated_at ?? asOf;
    if (data.attributes.balances.length < 100) break;
  }
  return { balances, asOf };
}
