import type {
  PolicyCreateParams,
  SolanaProgramInstructionCondition,
  SolanaTokenProgramInstructionCondition,
  SolanaTokenProgramInstructionConditionField,
} from '@privy-io/node/resources';

import { env } from './env';
import { privy } from './privy';
import { cluster, PROGRAMS, USDC_MINT, usdcUnits } from './solana';
import { TITAN_PROGRAM } from './titan';

/**
 * The server signer: our key quorum, added to each user's wallet by the app after sign-in and limited
 * by the policy below. The user stays the wallet's owner.
 */
export const SIGNER_ID = env.PRIVY_KEY_QUORUM_ID;

/** Hard cap for one server-signed USDC transfer, enforced by Privy. The server also checks its own limits. */
export const MAX_TRANSFER_USD = 1000;

const method = 'signAndSendTransaction' as const;
const programIs = (programId: string): SolanaProgramInstructionCondition => ({
  field_source: 'solana_program_instruction',
  field: 'programId',
  operator: 'eq',
  value: programId,
});
const tokenField = (
  field: SolanaTokenProgramInstructionConditionField,
  operator: 'eq' | 'lte',
  value: string,
): SolanaTokenProgramInstructionCondition => ({ field_source: 'solana_token_program_instruction', field, operator, value });

/**
 * What the server may sign. Privy refuses anything not allowed here, and every instruction in a
 * transaction must be allowed. Never allow CloseAccount: it lets sponsored rent be drained.
 * - signAndSendTransaction: withdrawals (USDC transfers, Privy pays the gas).
 * - signTransaction: buys. The user signs a Titan swap; our fee payer co-signs and sends it. The server
 *   also checks each swap pays out to the user's own token account before asking for a signature.
 * After changing this, run `npm run policy:update` (updates the policy every wallet already has).
 */
export function signerPolicy(): PolicyCreateParams {
  return {
    version: '1.0',
    chain_type: 'solana',
    name: `Altio server signer (${env.SOLANA_CLUSTER})`,
    rules: [
      {
        name: `USDC transfer up to $${MAX_TRANSFER_USD}`,
        method,
        action: 'ALLOW',
        conditions: [
          tokenField('instructionName', 'eq', 'TransferChecked'),
          tokenField('TransferChecked.mint', 'eq', USDC_MINT),
          tokenField('TransferChecked.amount', 'lte', usdcUnits(MAX_TRANSFER_USD).toString()),
        ],
      },
      { name: 'Create the recipient token account', method, action: 'ALLOW', conditions: [programIs(PROGRAMS.associatedToken)] },
      { name: 'Compute budget', method, action: 'ALLOW', conditions: [programIs(PROGRAMS.computeBudget)] },
      { name: 'Buy: Titan swap', method: 'signTransaction', action: 'ALLOW', conditions: [programIs(TITAN_PROGRAM)] },
      { name: 'Buy: compute budget', method: 'signTransaction', action: 'ALLOW', conditions: [programIs(PROGRAMS.computeBudget)] },
    ],
  };
}

/** Is our signer on this wallet? */
export async function signerAttached(walletId: string): Promise<boolean> {
  const wallet = await privy.wallets().get(walletId);
  return wallet.additional_signers.some((s) => s.signer_id === SIGNER_ID);
}

/** Signs and sends a transaction from a user's wallet with the server's key. Privy pays the gas. */
export async function sendFromUser(walletId: string, transaction: string, idempotencyKey?: string) {
  return privy.wallets().solana().signAndSendTransaction(walletId, {
    caip2: cluster.caip2,
    transaction,
    sponsor: true,
    authorization_context: { authorization_private_keys: [env.PRIVY_AUTH_PRIVATE_KEY] },
    ...(idempotencyKey ? { idempotency_key: idempotencyKey } : {}),
  });
}
