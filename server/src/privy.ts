import { PrivyClient, type User } from '@privy-io/node';

import { env } from './env';

export const privy = new PrivyClient({ appId: env.PRIVY_APP_ID, appSecret: env.PRIVY_APP_SECRET });

/** The user's email (email login or Google), Google's name if any, and embedded Solana wallet. */
export function summarizeUser(user: User) {
  let email: string | null = null;
  let googleName: string | null = null;
  let wallet: { id: string | null; address: string } | null = null;
  for (const a of user.linked_accounts) {
    if (a.type === 'email') email = a.address;
    else if (a.type === 'google_oauth') {
      if (!email) email = a.email;
      googleName = a.name;
    }
    else if (a.type === 'wallet' && 'chain_type' in a && a.chain_type === 'solana' && a.connector_type === 'embedded' && !wallet)
      wallet = { id: 'id' in a ? a.id : null, address: a.address };
  }
  return { email, googleName, wallet };
}
