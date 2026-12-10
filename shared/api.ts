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
  /**
   * The server signer the app should add to the wallet (Privy `addSigners`), and whether it is on it.
   * Null when the server has no signer policy set up yet or the user has no wallet.
   */
  signer: { signerId: string; policyId: string; attached: boolean } | null;
};

/**
 * GET /balance. Dollar amounts are decimal strings ("18.75") so nothing is lost to floating point;
 * the app formats them. The app never sees tokens, only dollars.
 */
export type BalanceResponse = {
  /** Cash plus every holding. */
  totalUsd: string;
  /** USDC in the wallet, at $1 each. SIPs are paid from it and withdrawals come out of it. */
  cash: { usd: string };
  /** Fund positions (tokenized ETFs, vaults, loops). Empty until SIPs exist. */
  holdings: { assetId: string; name: string; usd: string }[];
  /** Where the numbers came from: read from the chain, or CoinGecko's wallet balances (mainnet). */
  source: 'chain' | 'coingecko';
  /** ISO time the numbers are from. */
  asOf: string;
};

/**
 * Where a withdrawal goes. 'address' is any Solana wallet address the user pastes. 'wallet' (a wallet the
 * user connected, e.g. through Mobile Wallet Adapter) comes later.
 */
export type WithdrawalDestination = { kind: 'address'; address: string } | { kind: 'wallet'; walletId: string };

/** POST /withdrawals */
export type CreateWithdrawalRequest = {
  /** Dollars as a decimal string, e.g. "25" or "12.50". At least $1. */
  amount: string;
  to: WithdrawalDestination;
  /** Which wallet pays: the user's embedded wallet. 'external' (a connected wallet signing itself) comes later. */
  source: 'embedded' | 'external';
  /** Made by the app once per confirm; sending the same key again returns the same withdrawal. */
  idempotencyKey: string;
};

/** POST /withdrawals and GET /withdrawals/:id */
export type WithdrawalResponse = {
  id: string;
  /** 'sent' = broadcast, usually confirmed within seconds; 'confirmed' = on chain. */
  status: 'pending' | 'sent' | 'confirmed' | 'failed';
  amountUsd: string;
  toAddress: string;
  txHash: string | null;
  cluster: 'devnet' | 'mainnet-beta';
  createdAt: string;
};

export type ApiError = { error: string };
