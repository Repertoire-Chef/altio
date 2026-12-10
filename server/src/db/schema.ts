import { bigint, index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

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
