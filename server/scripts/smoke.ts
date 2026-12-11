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

const call = async (path: string, label: string, headers: Record<string, string> = {}) => {
  const res = await fetch(`${base}${path}`, { headers });
  console.log(`${path} ${label}: ${res.status}`, JSON.stringify(await res.json()));
};
const user = { authorization: `Bearer ${access_token}` };

await call('/me', 'no token');
await call('/me', 'bad token', { authorization: 'Bearer nope' });
await call('/me', 'test user', user);
await call('/balance', 'no token');
await call('/balance', 'test user', user);
await call('/strategies', 'no token');
await call('/strategies', 'test user', user);
