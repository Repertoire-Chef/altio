/**
 * Sends a test push to every device of one user: `npm run push:test -- <email> [url]`.
 * The app must be signed in as that user with notifications allowed (its token is then in push_tokens).
 */
import { eq } from 'drizzle-orm';

import { db } from '../src/db';
import { notifications, pushTokens, users } from '../src/db/schema';
import { notify } from '../src/notifications';

const [email, url = '/activity'] = process.argv.slice(2);
if (!email) {
  console.error('Usage: npm run push:test -- <email> [url]');
  process.exit(1);
}
const [user] = await db.select().from(users).where(eq(users.email, email));
if (!user) {
  console.error(`No user with email ${email}`);
  process.exit(1);
}
const devices = await db.select().from(pushTokens).where(eq(pushTokens.userId, user.id));
console.log(`${devices.length} device(s) for ${email}`);
const key = `test:${user.id}:${Date.now()}`;
await notify({ userId: user.id, key, kind: 'test', title: 'Test notification', body: 'Push notifications are working.', url });
const [row] = await db.select().from(notifications).where(eq(notifications.key, key));
console.log(`Status: ${row?.status}${row?.error ? ` (${row.error})` : ''}`);
process.exit(0);
