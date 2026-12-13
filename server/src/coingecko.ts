import { env } from './env';

/**
 * CoinGecko Pro API: wallet balances, coin market data and on-chain token data. Mainnet only: CoinGecko does
 * not index devnet. Docs: https://docs.coingecko.com/reference/introduction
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
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'x-cg-pro-api-key': env.COINGECKO_API_KEY, accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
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

/** CoinGecko RWA (real-world asset) market data: price and 1-year change of each asset's tokenized market. */
export async function coingeckoRwaMarkets(ids: string[]) {
  const rows = await get<
    { id: string; tokenized_market_data?: { current_price?: number | null; price_change_percentage_1y_in_currency?: number | null } }[]
  >(`/rwas/markets?ids=${ids.map(encodeURIComponent).join(',')}&price_change_percentage=1y&per_page=250`);
  return new Map(
    rows.map((r) => [
      r.id,
      {
        priceUsd: r.tokenized_market_data?.current_price ?? null,
        change1yPct: r.tokenized_market_data?.price_change_percentage_1y_in_currency ?? null,
      },
    ]),
  );
}

export type RwaToken = {
  id: string;
  symbol: string;
  name: string;
  platforms: Record<string, string>;
  issuer_details: { id: string; name: string };
};

/** One RWA (e.g. "apple") with its tokens on every chain and their issuers. */
export async function coingeckoRwaTokens(rwaId: string) {
  const r = await get<{ id: string; tokens?: RwaToken[] }>(`/rwas/${encodeURIComponent(rwaId)}?tokens=true`);
  return r.tokens ?? [];
}

type OnchainToken = {
  attributes: { address: string; total_reserve_in_usd: string | null; volume_usd: { h24: string | null } };
};

/** DEX liquidity (all pools) and 24-hour volume for up to 30 Solana tokens, keyed by mint. */
export async function coingeckoSolanaTokens(mints: string[]) {
  const { data } = await get<{ data: OnchainToken[] }>(`/onchain/networks/solana/tokens/multi/${mints.join(',')}`);
  return new Map(
    data.map((t) => [
      t.attributes.address,
      { poolUsd: num(t.attributes.total_reserve_in_usd), volume24hUsd: num(t.attributes.volume_usd.h24) },
    ]),
  );
}

const num = (v: string | null | undefined) => {
  const n = Number(v);
  return v == null || !Number.isFinite(n) ? null : n;
};

/**
 * An RWA's price history in dollars: [ms, price] pairs, oldest first. Up to 90 days come hourly, longer ranges
 * daily (CoinGecko picks).
 */
export async function coingeckoRwaChart(rwaId: string, days: number | 'max'): Promise<[number, number][]> {
  const res = await get<{ tokenized_prices?: [number, number][] }>(`/rwas/${encodeURIComponent(rwaId)}/market_chart?vs_currency=usd&days=${days}`);
  return res.tokenized_prices ?? [];
}
