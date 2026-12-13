/**
 * Exercises the plans API with the Privy test user, without moving money: starts a weekly Friday plan (first
 * payment on a later day), checks refusals, pauses, resumes and stops it. Needs the server running.
 *   npx tsx --env-file=.env scripts/plans-check.ts
 */
import { env } from '../src/env';
import { privy } from '../src/privy';

const base = `http://localhost:${env.PORT}`;
const { access_token } = await privy.apps().getTestAccessToken();
const headers = { authorization: `Bearer ${access_token}`, 'content-type': 'application/json' };
const key = () => `check-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const call = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json();
  console.log(`${method} ${path} → ${res.status}`, JSON.stringify(json));
  return json as { id?: string };
};

// Today in New York must not be a Friday, or this plan would pay straight away.
const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date());
if (ny === 'Fri') {
  console.error('Today is Friday in New York: the plan would buy now. Run this on another day.');
  process.exit(1);
}

const plan = await call('POST', '/plans', { strategyId: 'sp500', amount: '10', schedule: { every: 'week', day: 5 }, idempotencyKey: key() });
await call('POST', '/plans', { strategyId: 'sp500', amount: '10', schedule: { every: 'week', day: 5 }, idempotencyKey: key() }); // 409: one per fund
await call('POST', '/plans', { strategyId: 'allez-vault', amount: '10', schedule: { every: 'week', day: 5 }, idempotencyKey: key() }); // 409: not yet
await call('POST', '/plans', { strategyId: 'gold', amount: '10', schedule: { every: 'week', day: 6 }, idempotencyKey: key() }); // 400: Saturday
await call('POST', '/plans', { strategyId: 'gold', amount: '5', schedule: { every: 'month', day: 3 }, idempotencyKey: key() }); // 400: < $10
await call('GET', '/plans');
if (plan.id) {
  await call('POST', `/plans/${plan.id}/pause`);
  await call('POST', `/plans/${plan.id}/resume`);
  await call('POST', `/plans/${plan.id}/stop`);
}
await call('GET', '/plans');
process.exit(0);
