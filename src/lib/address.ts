/** Solana addresses are base58, 32–44 characters. */
export const isSolanaAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);

/** "7Hc9…k2Qp" */
export const shortAddress = (s: string) => `${s.slice(0, 4)}…${s.slice(-4)}`;

/** Orb explorer link for a transaction (DESIGN.md §7.3). */
export const orbTxUrl = (signature: string, cluster: 'devnet' | 'mainnet-beta' = 'mainnet-beta') =>
  cluster === 'devnet'
    ? // Orb has no /history page on devnet.
      `https://orbmarkets.io/tx/${signature}?cluster=devnet`
    : `https://orbmarkets.io/tx/${signature}/history?cluster=mainnet-beta`;
