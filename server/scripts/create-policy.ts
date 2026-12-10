/**
 * Creates the server signer's policy in Privy and prints its id. Put it in server/.env as
 * PRIVY_SIGNER_POLICY_ID. Run again (and update .env) whenever signerPolicy() changes:
 *   npm run policy:create
 */
import { privy } from '../src/privy';
import { signerPolicy } from '../src/signer';

const policy = await privy.policies().create(signerPolicy());
console.log(`PRIVY_SIGNER_POLICY_ID=${policy.id}`);
