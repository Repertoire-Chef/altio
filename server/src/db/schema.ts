import { bigint, boolean, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import type { StrategySource } from '../strategies/catalog';

/** One row per Privy user, created the first time they reach the backend. */
export const users = pgTable('users', {
  /** Privy DID, e.g. did:privy:… */
  id: text('id').primaryKey(),
  email: text('email'),
  /** Embedded Solana wallet (Privy wallet id + address). */
  walletId: text('wallet_id'),
  walletAddress: text('wallet_address'),
  /** When we first saw our server signer on the wallet; null = not attached. */
  signerAttachedAt: timestamp('signer_attached_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * USDC sent out of a user's wallet. A row is written before sending, so every attempt is on record.
 * status: pending (about to send) → sent (Privy broadcast it) → confirmed | failed.
 */
export const withdrawals = pgTable(
  'withdrawals',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    /** Chosen by the app per slide, so a retried request never sends twice. */
    idempotencyKey: text('idempotency_key').notNull(),
    /** USDC base units (6 decimals). */
    amountUnits: bigint('amount_units', { mode: 'bigint' }).notNull(),
    fromAddress: text('from_address').notNull(),
    toAddress: text('to_address').notNull(),
    status: text('status', { enum: ['pending', 'sent', 'confirmed', 'failed'] }).notNull().default('pending'),
    txHash: text('tx_hash'),
    /** Why it failed, for us (never shown to the user as is). */
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('withdrawals_user_key').on(t.userId, t.idempotencyKey), index('withdrawals_user_created').on(t.userId, t.createdAt)],
);

/** One-off buys ("Invest once"). Recurring plans (SIPs) come later and reuse this for each payment. */
export const investments = pgTable(
  'investments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    /** Chosen by the app per slide, so a retried request never buys twice. */
    idempotencyKey: text('idempotency_key').notNull(),
    strategyId: text('strategy_id')
      .notNull()
      .references(() => strategies.id),
    /** USDC base units (6 decimals) spent. */
    amountUnits: bigint('amount_units', { mode: 'bigint' }).notNull(),
    walletAddress: text('wallet_address').notNull(),
    /**
     * The token bought (whichever eligible issuer gave the most), set once quoted: CoinGecko token and issuer
     * ids, mint and decimals. Never shown to the user, who sees one total per strategy.
     */
    tokenId: text('token_id'),
    issuerId: text('issuer_id'),
    outputMint: text('output_mint'),
    outputDecimals: integer('output_decimals'),
    /** Titan's quoted amount, and what actually arrived (read from the confirmed transaction). */
    quotedUnits: bigint('quoted_units', { mode: 'bigint' }),
    receivedUnits: bigint('received_units', { mode: 'bigint' }),
    status: text('status', { enum: ['pending', 'sent', 'confirmed', 'failed'] }).notNull().default('pending'),
    txHash: text('tx_hash'),
    /** Why it failed, for us (never shown to the user as is). */
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('investments_user_key').on(t.userId, t.idempotencyKey), index('investments_user_created').on(t.userId, t.createdAt)],
);

/**
 * What users can invest in. Written from `src/strategies/catalog.ts` when the server starts (the catalogue lives
 * in git); a strategy dropped from the catalogue is marked inactive, never deleted, so plans can still point at it.
 */
export const strategies = pgTable('strategies', {
  id: text('id').primaryKey(),
  group: text('group', { enum: ['core', 'stocks', 'income', 'lending', 'leveraged'] }).notNull(),
  kind: text('kind', { enum: ['token', 'vault', 'pool', 'loop'] }).notNull(),
  name: text('name').notNull(),
  source: text('source').notNull(),
  byline: text('byline').notNull(),
  backedBy: text('backed_by').notNull(),
  risk: text('risk', { enum: ['low', 'mid', 'midhigh', 'high'] }).notNull(),
  mono: text('mono').notNull(),
  note: text('note'),
  /** Where the live figures come from (CoinGecko ids, Kamino addresses). */
  data: jsonb('data').$type<StrategySource>().notNull(),
  sort: integer('sort').notNull(),
  active: boolean('active').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Latest live figures per strategy (mainnet, from CoinGecko and Kamino), refreshed every few minutes.
 * Display numbers only: never used to price a buy or a withdrawal. Percentages are in percent.
 */
export const strategyMetrics = pgTable('strategy_metrics', {
  strategyId: text('strategy_id')
    .primaryKey()
    .references(() => strategies.id),
  priceUsd: doublePrecision('price_usd'),
  change1yPct: doublePrecision('change_1y_pct'),
  poolUsd: doublePrecision('pool_usd'),
  volume24hUsd: doublePrecision('volume_24h_usd'),
  apyPct: doublePrecision('apy_pct'),
  apy30dPct: doublePrecision('apy_30d_pct'),
  tvlUsd: doublePrecision('tvl_usd'),
  lentPct: doublePrecision('lent_pct'),
  freeUsd: doublePrecision('free_usd'),
  /** When these figures were last refreshed successfully. */
  asOf: timestamp('as_of', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Token issuers, by CoinGecko issuer id (e.g. "xstocks-ecosystem"). Every issuer CoinGecko lists for our assets
 * is saved; `enabled` mirrors ENABLED_ISSUERS in strategies/catalog.ts (a decision made in code, reviewed).
 */
export const rwaIssuers = pgTable('rwa_issuers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  enabled: boolean('enabled').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Solana tokens of each asset (one per issuer), from CoinGecko's `/rwas/{id}?tokens=true`, plus what a buy needs
 * (mint, decimals, token program) and the result of the eligibility checks. Refreshed by strategies/tokens.ts.
 */
export const rwaTokens = pgTable(
  'rwa_tokens',
  {
    /** CoinGecko token id, e.g. "apple-xstock". */
    id: text('id').primaryKey(),
    /** CoinGecko RWA id of the asset it represents, e.g. "apple". */
    rwaId: text('rwa_id').notNull(),
    issuerId: text('issuer_id')
      .notNull()
      .references(() => rwaIssuers.id),
    symbol: text('symbol').notNull(),
    name: text('name').notNull(),
    mint: text('mint').notNull(),
    /** Read from the chain by the checks. */
    decimals: integer('decimals'),
    tokenProgram: text('token_program'),
    /**
     * Units of the asset per token (Token-2022 scaled UI amount, e.g. 1.0033 after dividends are folded in);
     * 1 when the mint has none. Buys compare issuers in units of the asset: tokens × multiplier.
     */
    multiplier: doublePrecision('multiplier'),
    /** Passed every check last time it was checked; only eligible tokens are bought. */
    eligible: boolean('eligible').notNull().default(false),
    /** Why not (or what the last check measured), for us. */
    reason: text('reason'),
    checkedAt: timestamp('checked_at', { withTimezone: true }),
    /** Still listed by CoinGecko. */
    active: boolean('active').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('rwa_tokens_rwa').on(t.rwaId), uniqueIndex('rwa_tokens_mint').on(t.mint)],
);
