/**
 * End-to-end check of the API with a Privy test account (no device needed):
 *   npm run smoke [-- test-XXXX@privy.io]
 * Requires test accounts to be enabled in the Privy dashboard. Never prints the token.
 */
import { privy } from '../src/privy';
import { env } from '../src/env';

const base = `http://localhost:${env.PORT}`;
const email = process.argv[2];
const { access_token } = await privy.apps().getTestAccessToken(email ? { email } : undefined);

const call = async (label: string, headers: Record<string, string> = {}) => {
  const res = await fetch(`${base}/me`, { headers });
  console.log(`${label}: ${res.status}`, JSON.stringify(await res.json()));
};

await call('no token');
await call('bad token', { authorization: 'Bearer nope' });
await call('test user', { authorization: `Bearer ${access_token}` });
