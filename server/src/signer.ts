import type {
  PolicyCreateParams,
  SolanaProgramInstructionCondition,
  SolanaTokenProgramInstructionCondition,
  SolanaTokenProgramInstructionConditionField,
} from '@privy-io/node/resources';

import { env } from './env';
import { privy } from './privy';
import { PROGRAMS, USDC_MINT, usdcUnits } from './solana';
import { TITAN_PROGRAM } from './titan';

/**
 * The server signer: our key quorum, added to each user's wallet by the app after sign-in and limited
 * by the policy below. The user stays the wallet's owner.
 */
export const SIGNER_ID = env.PRIVY_KEY_QUORUM_ID;

/** Hard cap for one server-signed USDC transfer, enforced by Privy. The server also checks its own limits. */
export const MAX_TRANSFER_USD = 1000;

const method = 'signTransaction' as const;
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
 * - signTransaction: withdrawals and buys. The user's wallet signs, our fee payer co-signs (pays the fee and any
 *   new token account's rent) and sends it. Withdrawals are USDC transfers; buys are Titan swaps, and the server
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
      { name: 'Buy: Titan swap', method, action: 'ALLOW', conditions: [programIs(TITAN_PROGRAM)] },
    ],
  };
}

/** Is our signer on this wallet? */
export async function signerAttached(walletId: string): Promise<boolean> {
  const wallet = await privy.wallets().get(walletId);
  return wallet.additional_signers.some((s) => s.signer_id === SIGNER_ID);
}

/**
 * Has the user's wallet sign a transaction with the server's key (Privy checks it against the policy).
 * Returns the base64 wire transaction with the user's signature; the fee payer still has to sign it.
 */
export async function signAsUser(walletId: string, transaction: string): Promise<string> {
  const { signed_transaction } = await privy.wallets().solana().signTransaction(walletId, {
    transaction,
    authorization_context: { authorization_private_keys: [env.PRIVY_AUTH_PRIVATE_KEY] },
  });
  return signed_transaction;
}
