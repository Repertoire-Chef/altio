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
