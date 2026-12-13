import type { RiskLevel, StrategyGroup, StrategyKind } from '../../../shared/api';

/**
 * Where a strategy's live figures come from. All mainnet: CoinGecko and Kamino don't index devnet.
 * - rwa: a real-world asset (a stock, ETF or gold) by its CoinGecko RWA id (`/rwas/{id}`). Its Solana tokens,
 *   one per issuer, are found on CoinGecko and checked (strategies/tokens.ts); each buy goes to whichever
 *   eligible token gives the most of the asset at that moment. The user only ever sees the total.
 * - kaminoVault: a Kamino vault address.
 * - kaminoReserve: one reserve (the USDC pool) in a Kamino lending market.
 * - fixed: figures typed in by hand, not checked live.
 */
export type StrategySource =
  | { type: 'rwa'; rwaId: string }
  | { type: 'kaminoVault'; vault: string }
  | { type: 'kaminoReserve'; market: string; reserve: string }
  | { type: 'fixed'; apyPct: number };

/**
 * Token issuers we buy from, by CoinGecko issuer id (`issuer_details.id`). Adding one is a decision, not data:
 * check that any wallet may hold its tokens, which countries it serves, how it pays dividends and when it can
 * pause. Its tokens then still have to pass the automatic checks in strategies/tokens.ts. Issuers CoinGecko
 * lists that aren't here are saved too, switched off.
 */
export const ENABLED_ISSUERS = [
  // Stocks and ETFs. Backed (Liechtenstein SPV), sold through Kraken; not for US persons.
  'xstocks-ecosystem',
  // Stocks and ETFs. Shares held at Backpack's broker, redeemable 1:1; self-custodied, wallet-to-wallet.
  'backpack-securities-ecosystem',
  // Gold. PAXG: Paxos, 1 troy oz per token (Token-2022; Paxos holds a permanent delegate).
  'paxos-ecosystem',
  // Gold. XAUt0: LayerZero OFT run by Everdawn Labs (USDT0); each is 1 XAUt (1 troy oz) locked on Ethereum.
  'tether-ecosystem',
];

export type CatalogEntry = {
  id: string;
  group: StrategyGroup;
  kind: StrategyKind;
  name: string;
  source: string;
  byline?: string;
  backedBy: string;
  risk: RiskLevel;
  mono: string;
  note?: string;
  data: StrategySource;
};

/** A stock or ETF; `rwaId` is its CoinGecko RWA id. */
const share = (
  id: string,
  group: StrategyGroup,
  name: string,
  source: string,
  risk: RiskLevel,
  mono: string,
  rwaId: string,
  extra: Partial<CatalogEntry> = {},
): CatalogEntry => ({
  id,
  group,
  kind: 'token',
  name,
  source,
  backedBy: 'Real shares, 1:1',
  risk,
  mono,
  data: { type: 'rwa', rwaId },
  ...extra,
});

/**
 * Every Kamino vault and reserve below lends USDC (checked against each one's token mint, 2026-12-11).
 *
 *
 * The strategies, in display order (design/screens/Group-*.dc.html and the strategy sheet). Synced into the
 * `strategies` table when the server starts; an entry removed here is marked inactive, never deleted.
 */
export const CATALOG: CatalogEntry[] = [
  // Core funds
  share('sp500', 'core', 'S&P 500', '500 large US companies', 'low', 'ETF', 'spdr-s-p-500-etf-trust'),
  share('nasdaq100', 'core', 'Nasdaq-100', '100 large US companies, mostly tech', 'low', 'ETF', 'invesco-qqq-etf'),
  {
    id: 'gold',
    group: 'core',
    kind: 'token',
    name: 'Gold',
    source: 'Real gold, held in a vault',
    backedBy: 'Vaulted gold, 1:1',
    risk: 'low',
    mono: 'Au',
    // Physical gold tokens, 1 troy oz each (PAXG, XAUt0; issuers above). Not GLDx: that tracks the GLD ETF
    // (US hours, 0.40% a year), a different CoinGecko RWA.
    data: { type: 'rwa', rwaId: 'gold' },
  },

  // Top companies
  share('nvidia', 'stocks', 'NVIDIA', 'Chips and AI', 'midhigh', 'NV', 'nvidia'),
  share('alphabet', 'stocks', 'Alphabet', 'Google and YouTube', 'midhigh', 'GO', 'alphabet-class-a'),
  share('microsoft', 'stocks', 'Microsoft', 'Software and cloud', 'midhigh', 'MS', 'microsoft'),
  share('amazon', 'stocks', 'Amazon', 'Shopping and cloud', 'midhigh', 'AM', 'amazon'),
  share('apple', 'stocks', 'Apple', 'iPhone and Mac', 'midhigh', 'AP', 'apple'),
  share('mcdonalds', 'stocks', 'McDonald’s', 'Steadier, defensive pick', 'mid', 'MC', 'mcdonald-s'),

  // Managed income (Kamino vaults)
  {
    id: 'rockawayx-vault',
    group: 'income',
    kind: 'vault',
    name: 'RockawayX RWA Vault',
    source: 'Managed by RockawayX',
    backedBy: 'Mixed RWA credit',
    risk: 'mid',
    mono: 'K',
    // Kamino name "RWA USDC"; same admin as RockawayX's other vaults.
    data: { type: 'kaminoVault', vault: 'DWSXb18xZApz29vnQpgR2m6MynCT7PznaXt7Ut7M7KaP' },
  },
  {
    id: 'allez-vault',
    group: 'income',
    kind: 'vault',
    name: 'Allez Vault',
    source: 'About 65% real-world credit',
    backedBy: 'RWA and crypto loans',
    risk: 'mid',
    mono: 'K',
    data: { type: 'kaminoVault', vault: 'A1USdzqDHmw5oz97AkqAGLxEQZfFjASZFuy4T6Qdvnpo' },
  },
  {
    id: 'plume-re7-vault',
    group: 'income',
    kind: 'vault',
    name: 'Plume × Re7 Vault',
    source: 'Managed by Re7, one market',
    backedBy: 'Brazilian card payments',
    risk: 'mid',
    mono: 'K',
    data: { type: 'kaminoVault', vault: 'HJFEPRRRLBfJBfSJaC69r3nMYskViL9Yy1QLLAqjvnW' },
  },

  // Direct lending (USDC pool in one Kamino market)
  {
    id: 'plume-pool',
    group: 'lending',
    kind: 'pool',
    name: 'Plume pool',
    // Borrowers post nOPAL (Plume Nest / BlackOpal), backed by Brazilian card receivables. Isolated, curated by Re7.
    source: 'Lent against Brazilian card payments',
    backedBy: 'Brazilian card payments',
    risk: 'midhigh',
    mono: 'K',
    data: { type: 'kaminoReserve', market: 'HMNm3ZrAvG4zKVv5zpMDA6DKduc612156RUsdAAZf4TC', reserve: '9dAj2Aq3e8K1GKP1a61smvSkMQs8haehzeLjHyvf1D3T' },
  },
  {
    id: 'xstocks-pool',
    group: 'lending',
    kind: 'pool',
    name: 'xStocks lending pool',
    // Borrowers post xStocks (tokenized US shares, Chainlink prices) and borrow USDC.
    source: 'Lent against tokenized US stocks',
    backedBy: 'US stock tokens',
    risk: 'midhigh',
    mono: 'K',
    data: { type: 'kaminoReserve', market: '5wJeMrUYECGq41fxRESKALVcHnNX26TAWy4W98yULsua', reserve: '97zoywd8mPZsGTg8q1wdD2Wgkdrs2tqusp1Qqcxbyj7E' },
  },
  {
    id: 'huma-pool',
    group: 'lending',
    kind: 'pool',
    name: 'Huma pool',
    // Borrowers post PST, Huma's token for short loans that fund cross-border payments.
    source: 'Lent against loans that fund global payments',
    backedBy: 'Global payment loans',
    risk: 'midhigh',
    mono: 'K',
    // The Huma market has two USDC reserves; this is the main one.
    data: { type: 'kaminoReserve', market: '52FSGeeokLpgvgAMdqxyt5Hoc2TbUYj5b8yxrEdZ37Vf', reserve: '4QKFoFDzNFnvfkzVazABbCEfMwd3y1pZqUVzmpnkCphj' },
  },

  // Leveraged
  share('tqqq', 'leveraged', '3× Nasdaq-100', 'Aims for 3× the Nasdaq-100’s daily move', 'high', 'ETF', 'proshares-ultrapro-qqq', {
    note: 'Thin market, can be hard to sell',
  }),
  {
    id: 'prime-loop',
    group: 'leveraged',
    kind: 'loop',
    name: 'PRIME loop',
    // PRIME is Hastra's token backed by Figure's HELOC lending; looped against USDC on Loopscale.
    source: 'Borrows to buy more of a token backed by US home loans',
    backedBy: 'US home-equity loans',
    risk: 'high',
    mono: 'L',
    note: 'Liquidity not confirmed yet',
    // From a screenshot in the strategy sheet, not checked (DESIGN.md §8). The loop is built later.
    data: { type: 'fixed', apyPct: 43.45 },
  },
];
