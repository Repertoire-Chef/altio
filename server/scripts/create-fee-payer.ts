/**
 * Creates the fee-payer wallet for buys and saves its secret to server/.env as FEE_PAYER_SECRET (never
 * printed). Prints the address to fund with SOL. Does nothing if one already exists.
 *   npm run feepayer:create
 */
import { generateKeyPairSync } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createKeyPairSignerFromBytes, getBase58Decoder, getBase58Encoder } from '@solana/kit';

const envPath = join(import.meta.dirname, '..', '.env');
const existing = readFileSync(envPath, 'utf8').match(/^FEE_PAYER_SECRET=(.+)$/m)?.[1]?.trim();
if (existing) {
  const signer = await createKeyPairSignerFromBytes(getBase58Encoder().encode(existing));
  console.log(`A fee payer already exists: ${signer.address}`);
  process.exit(0);
}

// Ed25519: the raw private key is the last 32 bytes of the PKCS#8 DER; the public key the last 32 of SPKI.
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const seed = privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32);
const pub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
const secret = new Uint8Array([...seed, ...pub]);
const signer = await createKeyPairSignerFromBytes(secret);

appendFileSync(envPath, `\nFEE_PAYER_SECRET=${getBase58Decoder().decode(secret)}\n`);
console.log(`Saved FEE_PAYER_SECRET to server/.env. Fund this address with ~0.1 SOL on mainnet:\n${signer.address}`);
