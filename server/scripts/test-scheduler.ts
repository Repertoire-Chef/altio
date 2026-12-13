/**
 * Checks the scheduler without buying anything: a throwaway user with no wallet, so every attempt fails before
 * reaching the chain. Cleans up its rows afterwards.
 *   npx tsx --env-file=.env scripts/test-scheduler.ts
 */
import { eq, inArray } from 'drizzle-orm';

import { db } from '../src/db';
import { planPayments, plans, users } from '../src/db/schema';
import { _internals, addDays, dueOnOrAfter, listPlans, nyToday, updatePlan } from '../src/plans';

const USER = 'did:test:scheduler';
let failed = 0;
const t = (label: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

const today = nyToday();
const cleanup = async () => {
  const mine = await db.select({ id: plans.id }).from(plans).where(eq(plans.userId, USER));
  if (mine.length) await db.delete(planPayments).where(inArray(planPayments.planId, mine.map((p) => p.id)));
  await db.delete(plans).where(eq(plans.userId, USER));
  await db.delete(users).where(eq(users.id, USER));
};
await cleanup();
await db.insert(users).values({ id: USER, email: null, walletId: null, walletAddress: null });

// 1. A monthly plan whose day was 3 days ago (server "down" since): that day is missed, not bought late,
//    and the plan moves on to next month.
const past = addDays(today, -3);
const pastDay = Number(past.slice(8, 10));
const [monthly] = await db
  .insert(plans)
  .values({ userId: USER, strategyId: 'gold', idempotencyKey: 'test-1', amountUnits: 10_000_000n, every: 'month', day: pastDay, nextRunOn: past })
  .returning();
await _internals.createDuePayments();
const p1 = await db.select().from(planPayments).where(eq(planPayments.planId, monthly!.id));
t('past day recorded as missed', p1.map((p) => [p.dueOn, p.status, p.missReason]), [[past, 'missed', 'offline']]);
const [m2] = await db.select().from(plans).where(eq(plans.id, monthly!.id));
t('plan moved to a later day', m2!.nextRunOn > today, true);

// 2. A payment due today that can't be bought (no wallet): retried in ~2 hours, unless that's past midnight NY.
const [weekly] = await db
  .insert(plans)
  .values({ userId: USER, strategyId: 'sp500', idempotencyKey: 'test-2', amountUnits: 10_000_000n, every: 'week', day: 1, nextRunOn: addDays(today, 7) })
  .returning();
const [pay] = await db.insert(planPayments).values({ planId: weekly!.id, dueOn: today }).returning();
await _internals.runDuePayments();
const [after] = await db.select().from(planPayments).where(eq(planPayments.id, pay!.id));
const midnight = _internals.nyMidnight(addDays(today, 1));
const expect = Date.now() + 2 * 3600_000 < midnight.getTime() ? 'due' : 'missed';
t(`today's payment without a wallet → ${expect}`, after!.status, expect);
t('reason recorded', after!.error, 'Wallet not set up for investing');
if (expect === 'due') t('next attempt in about 2 hours', Math.round((after!.nextAttemptAt.getTime() - Date.now()) / 60_000), 120);

// 3. Yesterday's payment still failing: missed (its midnight has passed).
const [late] = await db.insert(planPayments).values({ planId: weekly!.id, dueOn: addDays(today, -1) }).returning();
await _internals.runDuePayments();
const [lateAfter] = await db.select().from(planPayments).where(eq(planPayments.id, late!.id));
t("yesterday's failing payment → missed", [lateAfter!.status, lateAfter!.missReason], ['missed', 'wallet']);

// 4. A paused plan's due payment is missed, not bought.
await db.update(plans).set({ status: 'paused' }).where(eq(plans.id, weekly!.id));
await db.update(planPayments).set({ status: 'due', nextAttemptAt: new Date(0) }).where(eq(planPayments.id, pay!.id));
await _internals.runDuePayments();
const [pausedAfter] = await db.select().from(planPayments).where(eq(planPayments.id, pay!.id));
t('paused plan → missed', [pausedAfter!.status, pausedAfter!.missReason], ['missed', 'paused']);

// 5. Change (Manage): a new amount applies from the next payment; days already due keep theirs.
await db.update(plans).set({ status: 'active' }).where(eq(plans.id, weekly!.id));
await db.update(planPayments).set({ amountUnits: 10_000_000n }).where(eq(planPayments.id, pay!.id));
const before = (await db.select().from(plans).where(eq(plans.id, weekly!.id)))[0]!;
await updatePlan(USER, weekly!.id, { amount: '25', schedule: { every: 'week', day: before.day } });
const [changed] = await db.select().from(plans).where(eq(plans.id, weekly!.id));
t('new amount saved', String(changed!.amountUnits), '25000000');
t('same day keeps the next payment', changed!.nextRunOn, before.nextRunOn);
const mine = (await listPlans(USER)).find((p) => p.id === weekly!.id)!;
t("a payment already due keeps its amount", mine.payments.find((x) => x.on === today)?.amountUsd, '10');
t('paused-day payment shows as paused', mine.payments.find((x) => x.on === today)?.status, 'paused');

// 6. Change the day: the next payment moves to the first new day after today (today's payment exists).
const newDay = before.day === 3 ? 4 : 3;
await updatePlan(USER, weekly!.id, { amount: '25', schedule: { every: 'week', day: newDay } });
const [moved] = await db.select().from(plans).where(eq(plans.id, weekly!.id));
t('next payment on the new day', moved!.nextRunOn, dueOnOrAfter({ every: 'week', day: newDay }, addDays(today, 1)));

await cleanup();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
