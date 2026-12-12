import type { RiskLevel, StrategyGroup, StrategyKind } from '../../../shared/api';

/**
 * Where a strategy's live figures come from. All mainnet: CoinGecko and Kamino don't index devnet.
 * - coingecko: an xStocks token (CoinGecko coin id + Solana mint).
 * - kaminoVault: a Kamino vault address.
 * - kaminoReserve: one reserve (the USDC pool) in a Kamino lending market.
 * - bullion: interchangeable gold tokens, each 1 troy oz of vaulted gold. The user sees one "Gold"; each buy
 *   goes to whichever token costs least per ounce at that moment (Jupiter quotes). Selling sells what was bought.
 * - fixed: figures typed in by hand, not checked live.
 */
export type StrategySource =
  | { type: 'coingecko'; coingeckoId: string; mint: string }
  | { type: 'kaminoVault'; vault: string }
  | { type: 'kaminoReserve'; market: string; reserve: string }
  | { type: 'bullion'; tokens: BullionToken[] }
  | { type: 'fixed'; apyPct: number };

/** One gold token in the "Gold" basket: 1 token = 1 troy oz. */
export type BullionToken = { symbol: string; coingeckoId: string; mint: string };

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

const xstock = (
  id: string,
  group: StrategyGroup,
  name: string,
  source: string,
  risk: RiskLevel,
  mono: string,
  coingeckoId: string,
  mint: string,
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
  data: { type: 'coingecko', coingeckoId, mint },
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
  xstock('sp500', 'core', 'S&P 500', '500 large US companies', 'low', 'ETF', 'sp500-xstock', 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W'),
  xstock('nasdaq100', 'core', 'Nasdaq-100', '100 large US companies, mostly tech', 'low', 'ETF', 'nasdaq-xstock', 'Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ'),
  {
    id: 'gold',
    group: 'core',
    kind: 'token',
    name: 'Gold',
    source: 'Real gold, held in a vault',
    backedBy: 'Vaulted gold, 1:1',
    risk: 'low',
    mono: 'Au',
    data: {
      type: 'bullion',
      // Checked on mainnet 2026-12-12. Not GLDx (an ETF tracker: US hours, 0.40% a year) or ORO GOLD (its gold is
      // leased out for yield, and it trades little). Order matters: the first token's 1-year return is shown.
      tokens: [
        // Paxos-issued Token-2022 mint: transfer fee 0, no transfer hook; Paxos holds a permanent delegate.
        { symbol: 'PAXG', coingeckoId: 'pax-gold', mint: '5GgRAEmv8ZxF2PR5hY72Qs5x1bnQ6UK2RbTPoqJ3wSwW' },
        // LayerZero OFT run by Everdawn Labs (USDT0); each is 1 XAUt locked on Ethereum.
        { symbol: 'XAUt0', coingeckoId: 'tether-gold-tokens', mint: 'AymATz4TCL9sWNEEV9Kvyz45CHVhDZ6kUgjTJPzLpU9P' },
      ],
    },
  },

  // Top companies
  xstock('nvidia', 'stocks', 'NVIDIA', 'Chips and AI', 'midhigh', 'NV', 'nvidia-xstock', 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh'),
  xstock('alphabet', 'stocks', 'Alphabet', 'Google and YouTube', 'midhigh', 'GO', 'alphabet-xstock', 'XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN'),
  xstock('microsoft', 'stocks', 'Microsoft', 'Software and cloud', 'midhigh', 'MS', 'microsoft-xstock', 'XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX'),
  xstock('amazon', 'stocks', 'Amazon', 'Shopping and cloud', 'midhigh', 'AM', 'amazon-xstock', 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg'),
  xstock('apple', 'stocks', 'Apple', 'iPhone and Mac', 'midhigh', 'AP', 'apple-xstock', 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp'),
  xstock('mcdonalds', 'stocks', 'McDonald’s', 'Steadier, defensive pick', 'mid', 'MC', 'mcdonald-s-xstock', 'XsqE9cRRpzxcGKDXj1BJ7Xmg4GRhZoyY1KpmGSxAWT2'),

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
  xstock('tqqq', 'leveraged', '3× Nasdaq-100', 'Aims for 3× the Nasdaq-100’s daily move', 'high', 'ETF', 'tqqq-xstock', 'XsjQP3iMAaQ3kQScQKthQpx9ALRbjKAjQtHg6TFomoc', {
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
