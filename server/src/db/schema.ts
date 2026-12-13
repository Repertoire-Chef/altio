import { sql } from 'drizzle-orm';
import { bigint, boolean, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import type { StrategySource } from '../strategies/catalog';

/** One row per Privy user, created the first time they reach the backend. */
export const users = pgTable('users', {
  /** Privy DID, e.g. did:privy:… */
  id: text('id').primaryKey(),
  email: text('email'),
  /**
   * What Home greets the user by: their first name from Google, or a generated one ("Silver Heron") for email
   * sign-in, which gives no name. `nameSource` says which, so a later Google link can replace a generated name.
   */
  displayName: text('display_name'),
  nameSource: text('name_source', { enum: ['google', 'generated'] }),
  /** Embedded Solana wallet (Privy wallet id + address). */
  walletId: text('wallet_id'),
  walletAddress: text('wallet_address'),
  /** When we first saw our server signer on the wallet; null = not attached. */
  signerAttachedAt: timestamp('signer_attached_at', { withTimezone: true }),
  /** Profile → Notifications switches (push only; Alerts lists everything). */
  notifyMissed: boolean('notify_missed').notNull().default(true),
  notifyPaid: boolean('notify_paid').notNull().default(true),
  notifyMoney: boolean('notify_money').notNull().default(true),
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
    /** Set when this buy is a SIP payment (one attempt at a plan_payments row); null for Invest once. */
    planPaymentId: uuid('plan_payment_id'),
    outputMint: text('output_mint'),
    outputDecimals: integer('output_decimals'),
    /** Titan's quoted amount, and what actually arrived (read from the confirmed transaction). */
    quotedUnits: bigint('quoted_units', { mode: 'bigint' }),
    receivedUnits: bigint('received_units', { mode: 'bigint' }),
    status: text('status', { enum: ['pending', 'sent', 'confirmed', 'failed'] }).notNull().default('pending'),
    txHash: text('tx_hash'),
    /** The signed transaction, re-sent until it lands or its blockhash expires (Solana drops some). */
    signedTx: text('signed_tx'),
    lastValidHeight: bigint('last_valid_height', { mode: 'bigint' }),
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

/**
 * A recurring plan (SIP): a fixed amount into one strategy every week (Mon–Fri) or month (day 1–28), paid from
 * cash at 10:00 New York time. One open plan per user and strategy. Payment days live in plan_payments.
 */
export const plans = pgTable(
  'plans',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    strategyId: text('strategy_id')
      .notNull()
      .references(() => strategies.id),
    /** Chosen by the app per slide, so a retried request never starts two plans. */
    idempotencyKey: text('idempotency_key').notNull(),
    /** USDC base units per payment. */
    amountUnits: bigint('amount_units', { mode: 'bigint' }).notNull(),
    every: text('every', { enum: ['week', 'month'] }).notNull(),
    /** Weekly: weekday, 1 = Monday … 5 = Friday. Monthly: day of the month, 1–28. */
    day: integer('day').notNull(),
    status: text('status', { enum: ['active', 'paused', 'stopped'] }).notNull().default('active'),
    /** The next payment day not yet turned into a plan_payments row (a New York date). */
    nextRunOn: date('next_run_on', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('plans_user_key').on(t.userId, t.idempotencyKey),
    uniqueIndex('plans_user_strategy_open').on(t.userId, t.strategyId).where(sql`${t.status} <> 'stopped'`),
    index('plans_due').on(t.status, t.nextRunOn),
  ],
);

/**
 * One payment day of a plan. 'due' waits for its next attempt; 'running' is being bought now; 'paid' bought;
 * 'missed' gave up (cash short until midnight New York, or the plan was paused). `investmentId` is the buy
 * that paid it (or the latest attempt).
 */
export const planPayments = pgTable(
  'plan_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id),
    /** The payment day (a New York date). */
    dueOn: date('due_on', { mode: 'string' }).notNull(),
    /** The plan's amount when this payment came due (USDC units), so changing the plan later doesn't rewrite it. */
    amountUnits: bigint('amount_units', { mode: 'bigint' }),
    status: text('status', { enum: ['due', 'running', 'paid', 'missed'] }).notNull().default('due'),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    investmentId: uuid('investment_id').references(() => investments.id),
    /**
     * Why a payment was missed, for the user: not enough cash, the buy kept failing, the wallet couldn't sign, the
     * server wasn't running that day, or the plan was paused / stopped before it ran.
     */
    missReason: text('miss_reason', { enum: ['cash', 'failed', 'wallet', 'offline', 'paused', 'stopped'] }),
    /** Why the last attempt failed or why it was missed, for us. */
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('plan_payments_day').on(t.planId, t.dueOn), index('plan_payments_next').on(t.status, t.nextAttemptAt)],
);

/**
 * USDC that arrived in a user's wallet ("Money added" in Activity), found on the chain by syncDeposits. Any
 * transaction that raised the wallet's USDC counts, whoever sent it.
 */
export const deposits = pgTable(
  'deposits',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    signature: text('signature').notNull(),
    amountUnits: bigint('amount_units', { mode: 'bigint' }).notNull(),
    /** When it landed (the block time). */
    at: timestamp('at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('deposits_signature').on(t.signature), index('deposits_user_at').on(t.userId, t.at)],
);

/** How far syncDeposits has read each user's USDC account: the newest signature already looked at. */
export const depositSync = pgTable('deposit_sync', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id),
  walletAddress: text('wallet_address').notNull(),
  lastSignature: text('last_signature'),
  syncedAt: timestamp('synced_at', { withTimezone: true }).notNull().defaultNow(),
});

/** What happened to a plan and when: shown on the fund page ("Plan paused", "paused 1 Dec"). */
export const planEvents = pgTable(
  'plan_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id),
    kind: text('kind', { enum: ['started', 'paused', 'resumed', 'stopped'] }).notNull(),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('plan_events_plan').on(t.planId, t.at)],
);

/**
 * A sale (DESIGN.md §6.8): part or all of a fund sold back to cash (USDC in the user's wallet). A fund bought from
 * several issuers is sold from each in proportion, one swap per token: those are sale_legs.
 */
export const sales = pgTable(
  'sales',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    idempotencyKey: text('idempotency_key').notNull(),
    strategyId: text('strategy_id')
      .notNull()
      .references(() => strategies.id),
    walletAddress: text('wallet_address').notNull(),
    /** What the user asked to sell, in USDC base units (the holding's value when `all`). */
    amountUnits: bigint('amount_units', { mode: 'bigint' }).notNull(),
    all: boolean('all').notNull().default(false),
    /** USDC that arrived, summed over the legs that landed. */
    receivedUnits: bigint('received_units', { mode: 'bigint' }),
    status: text('status', { enum: ['pending', 'sent', 'confirmed', 'failed'] }).notNull().default('pending'),
    /** Why it failed, for the user: price moved, not enough buyers, network busy, or anything else. */
    reason: text('reason', { enum: ['price', 'liquidity', 'network', 'other'] }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('sales_user_key').on(t.userId, t.idempotencyKey), index('sales_user_created').on(t.userId, t.createdAt)],
);

/** One swap of a sale: `inUnits` of one token sold for USDC. */
export const saleLegs = pgTable(
  'sale_legs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    saleId: uuid('sale_id')
      .notNull()
      .references(() => sales.id),
    tokenId: text('token_id').notNull(),
    mint: text('mint').notNull(),
    /** Tokens sold, in the token's base units. */
    inUnits: bigint('in_units', { mode: 'bigint' }).notNull(),
    /**
     * The share of "You put in" this leg takes away (USDC units): the user's cost of what was sold, in proportion,
     * so selling half halves what they put in and the gain stays true. Counted once the leg confirms.
     */
    costUnits: bigint('cost_units', { mode: 'bigint' }).notNull(),
    quotedUnits: bigint('quoted_units', { mode: 'bigint' }),
    receivedUnits: bigint('received_units', { mode: 'bigint' }),
    status: text('status', { enum: ['pending', 'sent', 'confirmed', 'failed'] }).notNull().default('pending'),
    txHash: text('tx_hash'),
    /** The signed transaction, re-sent until it lands or its blockhash expires (Solana drops some). */
    signedTx: text('signed_tx'),
    lastValidHeight: bigint('last_valid_height', { mode: 'bigint' }),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sale_legs_sale').on(t.saleId)],
);

/** Expo push tokens, one row per device the user signed in on. A token that Expo says is gone is deleted. */
export const pushTokens = pgTable('push_tokens', {
  token: text('token').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  platform: text('platform', { enum: ['android', 'ios'] }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every push we decided to send. `key` names the event (e.g. "missed:<payment id>"), so a scheduler tick that runs
 * twice never notifies twice: the row is written first, then sent. status: pending → sent | failed (no devices, or
 * Expo refused it; `error` says why).
 */
export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  key: text('key').notNull().unique(),
  kind: text('kind', { enum: ['paid', 'missed', 'lowcash', 'money', 'buyfail', 'sellfail', 'test'] }).notNull(),
  title: text('title').notNull(),
  body: text('body').notNull(),
  /** App route to open when tapped, e.g. "/sip/manage?fund=sp500". */
  url: text('url'),
  /** muted = the user turned this kind off in Profile: listed in Alerts, not pushed. */
  status: text('status', { enum: ['pending', 'sent', 'failed', 'muted'] }).notNull().default('pending'),
  error: text('error'),
  /** When the user saw it (opened Alerts or tapped the push); null = unread, the bell shows a dot. */
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
});
