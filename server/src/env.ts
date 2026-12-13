import { z } from 'zod';

/** Every setting the server needs. It refuses to start if one is missing (values are never logged). */
const schema = z.object({
  PORT: z.coerce.number().int().default(8787),
  PRIVY_APP_ID: z.string().min(1),
  PRIVY_APP_SECRET: z.string().min(1),
  PRIVY_KEY_QUORUM_ID: z.string().min(1),
  PRIVY_AUTH_PRIVATE_KEY: z.string().startsWith('wallet-auth:'),
  /** Created by `npm run policy:create`. Until it is set, the app is not asked to add the signer. */
  PRIVY_SIGNER_POLICY_ID: z.string().min(1).optional(),
  /** CoinGecko Pro key. Needed on mainnet (wallet balances) and later for fund prices. */
  COINGECKO_API_KEY: z.string().min(1).optional(),
  HELIUS_API_KEY: z.string().min(1),
  /** Titan swap API (portal.api.titan.exchange). Needed for buys. */
  TITAN_API_KEY: z.string().min(1).optional(),
  /**
   * Our fee-payer wallet for buys, base58 (64-byte secret). It pays fees and the rent of new token accounts,
   * and co-signs. Created by `npm run feepayer:create`; fund it with a little SOL.
   */
  FEE_PAYER_SECRET: z.string().min(80).optional(),
  SOLANA_CLUSTER: z.enum(['devnet', 'mainnet-beta']),
  DATABASE_URL: z.string().url(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
  console.error(`Missing or invalid settings (server/.env locally, Railway Variables in production): ${missing}`);
  process.exit(1);
}

export const env = parsed.data;
