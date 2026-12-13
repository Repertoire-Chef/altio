/**
 * Replaces the rules of the existing signer policy (PRIVY_SIGNER_POLICY_ID) with signerPolicy(). Wallets
 * already carrying the policy get the new rules; nobody has to add the signer again. Run after changing
 * signerPolicy() or SOLANA_CLUSTER:
 *   npm run policy:update
 */
import { env } from '../src/env';
import { privy } from '../src/privy';
import { signerPolicy } from '../src/signer';

if (!env.PRIVY_SIGNER_POLICY_ID) {
  console.error('PRIVY_SIGNER_POLICY_ID is not set. Run `npm run policy:create` first.');
  process.exit(1);
}
const { name, rules } = signerPolicy();
const policy = await privy.policies().update(env.PRIVY_SIGNER_POLICY_ID, { name, rules });
console.log(`Updated policy ${policy.id}: ${policy.rules.map((r) => r.name).join(', ')}`);
