import type { RiskLevel, StrategyGroup, StrategyKind } from '../../../shared/api';

/**
 * Where a strategy's live figures come from. All mainnet: CoinGecko and Kamino don't index devnet.
 * - coingecko: an xStocks token (CoinGecko coin id + Solana mint).
 * - kaminoVault: a Kamino vault address.
 * - kaminoReserve: one reserve (the USDC pool) in a Kamino lending market.
 * - fixed: figures typed in by hand, not checked live.
 */
export type StrategySource =
  | { type: 'coingecko'; coingeckoId: string; mint: string }
  | { type: 'kaminoVault'; vault: string }
  | { type: 'kaminoReserve'; market: string; reserve: string }
  | { type: 'fixed'; apyPct: number };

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
  xstock('sp500', 'core', 'S&P 500', 'SPYx · 500 large US companies', 'low', 'ETF', 'sp500-xstock', 'XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W', {
    byline: 'SPYx · tracks 500 large US companies',
  }),
  xstock('nasdaq100', 'core', 'Nasdaq-100', 'QQQx · 100 large US tech-heavy companies', 'low', 'ETF', 'nasdaq-xstock', 'Xs8S1uUs1zvS2p7iwtsG3b6fkhpvmwz4GYU3gWAmWHZ'),
  xstock('gold', 'core', 'Gold', 'GLDx · follows SPDR Gold Shares', 'low', 'ETF', 'gold-xstock', 'Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re'),

  // Top companies
  xstock('nvidia', 'stocks', 'NVIDIA', 'NVDAx · chips and AI', 'midhigh', 'NV', 'nvidia-xstock', 'Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh'),
  xstock('alphabet', 'stocks', 'Alphabet', 'GOOGLx · Google', 'midhigh', 'GO', 'alphabet-xstock', 'XsCPL9dNWBMvFtTmwcCA5v3xWPSMEBCszbQdiLLq6aN'),
  xstock('microsoft', 'stocks', 'Microsoft', 'MSFTx', 'midhigh', 'MS', 'microsoft-xstock', 'XspzcW1PRtgf6Wj92HCiZdjzKCyFekVD8P5Ueh3dRMX'),
  xstock('amazon', 'stocks', 'Amazon', 'AMZNx', 'midhigh', 'AM', 'amazon-xstock', 'Xs3eBt7uRfJX8QUs4suhyU8p2M6DoUDrJyWBa8LLZsg'),
  xstock('apple', 'stocks', 'Apple', 'AAPLx', 'midhigh', 'AP', 'apple-xstock', 'XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp'),
  xstock('mcdonalds', 'stocks', 'McDonald’s', 'MCDx · steadier, defensive pick', 'mid', 'MC', 'mcdonald-s-xstock', 'XsqE9cRRpzxcGKDXj1BJ7Xmg4GRhZoyY1KpmGSxAWT2'),

  // Managed income (Kamino vaults)
  {
    id: 'rockawayx-vault',
    group: 'income',
    kind: 'vault',
    name: 'RockawayX RWA Vault',
    source: 'Kamino · curated by RockawayX',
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
    source: 'Kamino · about 65% real-world credit',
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
    source: 'Kamino · one market (Plume)',
    backedBy: 'Plume Nest credit (nOPAL)',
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
    source: 'Kamino',
    backedBy: 'Plume Nest credit (nOPAL)',
    risk: 'midhigh',
    mono: 'K',
    data: { type: 'kaminoReserve', market: 'HMNm3ZrAvG4zKVv5zpMDA6DKduc612156RUsdAAZf4TC', reserve: '9dAj2Aq3e8K1GKP1a61smvSkMQs8haehzeLjHyvf1D3T' },
  },
  {
    id: 'xstocks-pool',
    group: 'lending',
    kind: 'pool',
    name: 'xStocks lending pool',
    source: 'Kamino',
    backedBy: 'Tokenized stocks',
    risk: 'midhigh',
    mono: 'K',
    data: { type: 'kaminoReserve', market: '5wJeMrUYECGq41fxRESKALVcHnNX26TAWy4W98yULsua', reserve: '97zoywd8mPZsGTg8q1wdD2Wgkdrs2tqusp1Qqcxbyj7E' },
  },
  {
    id: 'huma-pool',
    group: 'lending',
    kind: 'pool',
    name: 'Huma pool',
    source: 'Kamino',
    backedBy: 'Huma payment financing (PST)',
    risk: 'midhigh',
    mono: 'K',
    // The Huma market has two USDC reserves; this is the main one.
    data: { type: 'kaminoReserve', market: '52FSGeeokLpgvgAMdqxyt5Hoc2TbUYj5b8yxrEdZ37Vf', reserve: '4QKFoFDzNFnvfkzVazABbCEfMwd3y1pZqUVzmpnkCphj' },
  },

  // Leveraged
  xstock('tqqq', 'leveraged', '3× Nasdaq-100', 'TQQQx · resets daily, loses value in choppy markets', 'high', 'ETF', 'tqqq-xstock', 'XsjQP3iMAaQ3kQScQKthQpx9ALRbjKAjQtHg6TFomoc', {
    note: 'thin, can be hard to exit',
  }),
  {
    id: 'prime-loop',
    group: 'leveraged',
    kind: 'loop',
    name: 'PRIME loop',
    source: 'Loopscale · leveraged',
    backedBy: 'RWA yield token',
    risk: 'high',
    mono: 'L',
    note: 'Liquidity not confirmed yet',
    // From a screenshot in the strategy sheet, not checked (DESIGN.md §8). The loop is built later.
    data: { type: 'fixed', apyPct: 43.45 },
  },
];
