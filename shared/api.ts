/**
 * Types shared by the app and the server (server/). Types only, no runtime code, so both sides can
 * import this file without pulling in the other's dependencies.
 */

/** GET /me */
export type MeResponse = {
  userId: string;
  email: string | null;
  /** The user's embedded Solana wallet; null until Privy has created it. */
  wallet: { id: string | null; address: string } | null;
};

export type ApiError = { error: string };
