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

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
/** Bytes to base58 (a Solana signature or address). */
export function toBase58(bytes: Uint8Array): string {
  let zeros = 0;
  while (zeros < bytes.length && bytes[zeros] === 0) zeros++;
  const digits: number[] = [];
  for (let i = zeros; i < bytes.length; i++) {
    let carry = bytes[i];
    for (let j = 0; j < digits.length; j++) {
      carry += digits[j] << 8;
      digits[j] = carry % 58;
      carry = (carry / 58) | 0;
    }
    while (carry > 0) {
      digits.push(carry % 58);
      carry = (carry / 58) | 0;
    }
  }
  return '1'.repeat(zeros) + digits.reverse().map((d) => B58[d]).join('');
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
