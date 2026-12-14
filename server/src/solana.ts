import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  type Address,
  type Instruction,
} from '@solana/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync,
  getTransferCheckedInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from '@solana-program/token';

import { env } from './env';

/** Per-cluster settings. USDC has 6 decimals on both. */
const CLUSTERS = {
  devnet: {
    caip2: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
    rpc: 'https://devnet.helius-rpc.com',
    usdcMint: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
  },
  'mainnet-beta': {
    caip2: 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
    rpc: 'https://mainnet.helius-rpc.com',
    usdcMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  },
} as const;

export const cluster = CLUSTERS[env.SOLANA_CLUSTER];
export const USDC_MINT = address(cluster.usdcMint);
export const USDC_DECIMALS = 6;

export const PROGRAMS = {
  computeBudget: 'ComputeBudget111111111111111111111111111111',
  associatedToken: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
  token: TOKEN_PROGRAM_ADDRESS as string,
  token2022: 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb',
} as const;

export const rpc = createSolanaRpc(`${cluster.rpc}/?api-key=${env.HELIUS_API_KEY}`);

/** Mainnet, whatever SOLANA_CLUSTER is: token checks read real mints (CoinGecko and Titan are mainnet only). */
export const mainnet = {
  rpc: createSolanaRpc(`${CLUSTERS['mainnet-beta'].rpc}/?api-key=${env.HELIUS_API_KEY}`),
  usdcMint: address(CLUSTERS['mainnet-beta'].usdcMint),
};

/** Dollars (USDC) to base units, without floating-point drift. */
export function usdcUnits(amount: string | number): bigint {
  const [whole = '0', frac = ''] = String(amount).split('.');
  const cents = frac.padEnd(USDC_DECIMALS, '0').slice(0, USDC_DECIMALS);
  return BigInt(whole) * 10n ** BigInt(USDC_DECIMALS) + BigInt(cents || '0');
}

/**
 * Builds an unsigned transaction with `from` as fee payer (the sender, or whoever pays for it). When Privy sponsors gas it replaces the
 * fee payer and blockhash. The user's wallet signs later, through Privy.
 */
async function build(from: Address, instructions: Instruction[]): Promise<string> {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(from, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  return getBase64EncodedWireTransaction(compileTransaction(message));
}

/**
 * USDC from the user's wallet to `to` (a wallet address). Creates the recipient's token account if needed.
 * `feePayer`: another wallet pays the fee and the new token account's rent (our fee payer, for withdrawals);
 * by default the sender pays.
 */
export async function buildUsdcTransfer(from: string, to: string, amount: bigint, feePayer?: string): Promise<string> {
  const owner = address(from);
  const recipient = address(to);
  const payer = feePayer ? address(feePayer) : owner;
  const [source] = await findAssociatedTokenPda({ owner, mint: USDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const [destination] = await findAssociatedTokenPda({ owner: recipient, mint: USDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
  const signer = createNoopSigner(owner);
  return build(payer, [
    await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: createNoopSigner(payer), owner: recipient, mint: USDC_MINT }),
    getTransferCheckedInstruction({ source, mint: USDC_MINT, destination, authority: signer, amount, decimals: USDC_DECIMALS }),
  ]);
}

/** A plain SOL transfer. The signer policy does not allow these; used to check that Privy refuses it. */
export async function buildSolTransfer(from: string, to: string, lamports: bigint): Promise<string> {
  const owner = address(from);
  return build(owner, [getTransferSolInstruction({ source: createNoopSigner(owner), destination: address(to), amount: lamports })]);
}
