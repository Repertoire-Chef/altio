import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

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
