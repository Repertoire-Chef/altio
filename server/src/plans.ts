import { and, desc, eq, inArray, lte, ne } from 'drizzle-orm';

import type { PlanResponse, PlanSchedule } from '../../shared/api';
import { unitsToUsd } from './balance';
import { db } from './db';
import { investments, planEvents, planPayments, plans, rwaTokens, strategyMetrics, users } from './db/schema';
import { createInvestment, findByKey, getInvestment, InvestmentError, MAX_INVEST_USD, MIN_INVEST_USD, settleSentInvestments } from './investments';
import { sendPlanNotifications } from './notifications';
import { settleSentSales } from './sales';
import { env } from './env';
import { USDC_DECIMALS, usdcUnits } from './solana';
import { CATALOG } from './strategies/catalog';

/**
 * Plans (SIPs). Decisions (2026-12-13):
 * - Every payment runs at 10:00 New York time on its day, weekends included (monthly dates can fall on one).
 * - Not enough cash (or the buy fails): try again every 2 hours until midnight New York, then it's missed.
 *   The plan carries on.
 * - Starting a plan whose first payment day is today pays straight away.
 * - Pause, resume and stop are API only until the designer adds screens.
 *
 * The scheduler runs inside the server process once a minute. All its state is in Postgres (plans.next_run_on,
 * plan_payments), so a restart picks up where it left off; rows are claimed with SKIP LOCKED.
 */
const TZ = 'America/New_York';
const RUN_AT_MINUTES = 10 * 60;
const RETRY_MS = 2 * 60 * 60_000;
/** A buy that was sent but not yet confirmed is looked at again after this long. */
const RECHECK_MS = 60_000;

export class PlanError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404 | 409 = 400,
  ) {
    super(message);
  }
}

type Plan = typeof plans.$inferSelect;
type Payment = typeof planPayments.$inferSelect;

// ---- New York dates ("YYYY-MM-DD") ------------------------------------------

function nyParts(at: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

export const nyToday = (at = new Date()) => nyParts(at).date;

const toUtc = (d: string) => new Date(`${d}T00:00:00Z`);
const fromUtc = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => fromUtc(new Date(toUtc(d).getTime() + n * 86_400_000));

/** The instant New York's clock reads `date` 00:00. */
function nyMidnight(date: string): Date {
  let guess = toUtc(date).getTime();
  for (let i = 0; i < 2; i++) {
    const p = nyParts(new Date(guess));
    const shownAsUtc = Date.UTC(+p.date.slice(0, 4), +p.date.slice(5, 7) - 1, +p.date.slice(8, 10)) + p.minutes * 60_000;
    guess += toUtc(date).getTime() - shownAsUtc;
  }
  return new Date(guess);
}

/** The first payment day on or after `from`. */
export function dueOnOrAfter(s: PlanSchedule, from: string): string {
  if (s.every === 'week') {
    const dow = toUtc(from).getUTCDay();
    return addDays(from, (s.day - dow + 7) % 7);
  }
  const [y, m, d] = from.split('-').map(Number) as [number, number, number];
  const month = d <= s.day ? m : m + 1;
  return fromUtc(new Date(Date.UTC(y, month - 1, s.day)));
}

// ---- Starting and changing plans --------------------------------------------

function parseSchedule(s: unknown): PlanSchedule {
  const v = s as Partial<PlanSchedule> | null;
  if (v?.every === 'week' && Number.isInteger(v.day) && v.day! >= 1 && v.day! <= 5) return { every: 'week', day: v.day! };
  if (v?.every === 'month' && Number.isInteger(v.day) && v.day! >= 1 && v.day! <= 28) return { every: 'month', day: v.day! };
  throw new PlanError('Pick a weekday (Mon–Fri) or a day of the month (1–28)');
}

function parseAmount(amount: string): bigint {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(amount)) throw new PlanError('Enter an amount in dollars');
  const units = usdcUnits(amount);
  if (units < usdcUnits(MIN_INVEST_USD)) throw new PlanError(`SIPs start at $${MIN_INVEST_USD}`);
  if (units > usdcUnits(MAX_INVEST_USD)) throw new PlanError(`At most $${MAX_INVEST_USD.toLocaleString('en-US')} per payment`);
  return units;
}

/**
 * Starts a plan. Safe to call again with the same idempotency key. If the first payment day is today it is paid
 * now (this waits for the buy, up to ~35 s); otherwise the scheduler pays it on its day.
 */
export async function startPlan(input: {
  userId: string;
  strategyId: string;
  amount: string;
  schedule: unknown;
  idempotencyKey: string;
}): Promise<Plan> {
  const entry = CATALOG.find((e) => e.id === input.strategyId);
  if (!entry) throw new PlanError('Unknown strategy', 404);
  // Same as Invest once: stocks, ETFs and gold for now.
  if (entry.data.type !== 'rwa') throw new PlanError('SIPs into this one aren’t available yet', 409);
  const schedule = parseSchedule(input.schedule);
  const amountUnits = parseAmount(input.amount);

  const again = await db.query.plans.findFirst({
    where: and(eq(plans.userId, input.userId), eq(plans.idempotencyKey, input.idempotencyKey)),
  });
  if (again) return again;

  const today = nyToday();
  const first = dueOnOrAfter(schedule, today);
  const plan = await db.transaction(async (tx) => {
    const open = await tx.query.plans.findFirst({
      where: and(eq(plans.userId, input.userId), eq(plans.strategyId, input.strategyId), ne(plans.status, 'stopped')),
    });
    if (open) throw new PlanError('You already have a SIP in this fund', 409);
    const [created] = await tx
      .insert(plans)
      .values({
        userId: input.userId,
        strategyId: input.strategyId,
        idempotencyKey: input.idempotencyKey,
        amountUnits,
        every: schedule.every,
        day: schedule.day,
        // Today's payment (if any) is created below, so the scheduler starts from the next one.
        nextRunOn: first === today ? dueOnOrAfter(schedule, addDays(today, 1)) : first,
      })
      .returning();
    await tx.insert(planEvents).values({ planId: created!.id, kind: 'started' });
    if (first === today) await tx.insert(planPayments).values({ planId: created!.id, dueOn: today, amountUnits });
    return created!;
  });

  if (first === today) {
    const [payment] = await db.select().from(planPayments).where(and(eq(planPayments.planId, plan.id), eq(planPayments.dueOn, today)));
    if (payment && (await claim(payment.id))) await attempt(payment.id);
  }
  return plan;
}

async function ownPlan(userId: string, id: string) {
  const plan = await db.query.plans.findFirst({ where: and(eq(plans.id, id), eq(plans.userId, userId)) });
  if (!plan || plan.status === 'stopped') throw new PlanError('Not found', 404);
  return plan;
}

export async function pausePlan(userId: string, id: string) {
  const plan = await ownPlan(userId, id);
  if (plan.status === 'paused') return;
  await db.update(plans).set({ status: 'paused', updatedAt: new Date() }).where(eq(plans.id, id));
  await db.insert(planEvents).values({ planId: id, kind: 'paused' });
}

/** Resumes from the next payment day from today on (days while paused are not made up). */
export async function resumePlan(userId: string, id: string) {
  const plan = await ownPlan(userId, id);
  if (plan.status !== 'paused') return;
  const today = nyToday();
  let next = dueOnOrAfter(scheduleOf(plan), today);
  // Today's payment time already passed (or today's payment exists): start from the next one.
  const done = await db.query.planPayments.findFirst({ where: and(eq(planPayments.planId, id), eq(planPayments.dueOn, today)) });
  if (next === today && (done || nyParts(new Date()).minutes >= RUN_AT_MINUTES)) next = dueOnOrAfter(scheduleOf(plan), addDays(today, 1));
  await db.update(plans).set({ status: 'active', nextRunOn: next, updatedAt: new Date() }).where(eq(plans.id, id));
  await db.insert(planEvents).values({ planId: id, kind: 'resumed' });
}

export async function stopPlan(userId: string, id: string) {
  await ownPlan(userId, id);
  await db.update(plans).set({ status: 'stopped', updatedAt: new Date() }).where(eq(plans.id, id));
  await db.insert(planEvents).values({ planId: id, kind: 'stopped' });
}

/**
 * Changes a plan's amount and/or schedule (Manage → Change). Applies from the next payment: one already due today
 * keeps its amount. A new day moves the next payment to the first matching day from today on, unless today's
 * payment time has passed or today already has a payment.
 */
export async function updatePlan(userId: string, id: string, input: { amount: string; schedule: unknown }) {
  const plan = await ownPlan(userId, id);
  const schedule = parseSchedule(input.schedule);
  const amountUnits = parseAmount(input.amount);
  const today = nyToday();
  let next = dueOnOrAfter(schedule, today);
  const done = await db.query.planPayments.findFirst({ where: and(eq(planPayments.planId, id), eq(planPayments.dueOn, today)) });
  if (next === today && (done || nyParts(new Date()).minutes >= RUN_AT_MINUTES)) next = dueOnOrAfter(schedule, addDays(today, 1));
  const sameDay = plan.every === schedule.every && plan.day === schedule.day;
  await db
    .update(plans)
    .set({ amountUnits, every: schedule.every, day: schedule.day, ...(sameDay ? {} : { nextRunOn: next }), updatedAt: new Date() })
    .where(eq(plans.id, id));
}

const scheduleOf = (p: Plan): PlanSchedule => ({ every: p.every, day: p.day });

// ---- Reading plans -----------------------------------------------------------

/**
 * The user's open plans with what they've put in and what that is worth now (tokens bought × the token's
 * multiplier × the asset's price). One total per plan: never which issuer.
 */
export async function listPlans(userId: string): Promise<PlanResponse[]> {
  const rows = await db
    .select()
    .from(plans)
    .where(and(eq(plans.userId, userId), ne(plans.status, 'stopped')))
    .orderBy(desc(plans.createdAt));
  if (!rows.length) return [];

  const payments = await db
    .select({
      planId: planPayments.planId,
      dueOn: planPayments.dueOn,
      status: planPayments.status,
      missReason: planPayments.missReason,
      dueUnits: planPayments.amountUnits,
      amountUnits: investments.amountUnits,
      invStatus: investments.status,
      received: investments.receivedUnits,
      decimals: investments.outputDecimals,
      multiplier: rwaTokens.multiplier,
      price: strategyMetrics.priceUsd,
    })
    .from(planPayments)
    .leftJoin(investments, eq(investments.id, planPayments.investmentId))
    .leftJoin(rwaTokens, eq(rwaTokens.id, investments.tokenId))
    .leftJoin(strategyMetrics, eq(strategyMetrics.strategyId, investments.strategyId))
    .where(inArray(planPayments.planId, rows.map((r) => r.id)))
    .orderBy(planPayments.dueOn);
  const pauses = await db
    .select({ planId: planEvents.planId, at: planEvents.at })
    .from(planEvents)
    .where(and(inArray(planEvents.planId, rows.map((r) => r.id)), eq(planEvents.kind, 'paused')))
    .orderBy(desc(planEvents.at));

  return rows.map((p) => {
    const mine = payments.filter((x) => x.planId === p.id);
    const paid = mine.filter((x) => x.status === 'paid' && x.invStatus === 'confirmed');
    const putIn = paid.reduce((a, x) => a + (x.amountUnits ?? 0n), 0n);
    const value = paid.reduce(
      (a, x) => a + (x.received != null && x.decimals != null && x.price != null ? (Number(x.received) / 10 ** x.decimals) * (x.multiplier ?? 1) * x.price : 0),
      0,
    );
    const pending = mine.find((x) => x.status === 'due' || x.status === 'running');
    return {
      id: p.id,
      strategyId: p.strategyId,
      amountUsd: unitsToUsd(p.amountUnits, USDC_DECIMALS),
      schedule: scheduleOf(p),
      status: p.status as PlanResponse['status'],
      startedOn: mine[0]?.dueOn ?? p.nextRunOn,
      nextPaymentOn: pending?.dueOn ?? (p.status === 'active' ? p.nextRunOn : null),
      putInUsd: unitsToUsd(putIn, USDC_DECIMALS),
      valueUsd: value.toFixed(2),
      paidOn: paid.map((x) => x.dueOn),
      missedOn: mine.filter((x) => x.status === 'missed').map((x) => x.dueOn),
      pausedOn: p.status === 'paused' ? nyToday(pauses.find((e) => e.planId === p.id)?.at ?? p.updatedAt) : null,
      // Payment days that have happened, oldest first: paid, missed (with why), or skipped while paused.
      payments: mine
        .filter((x) => x.status === 'paid' || x.status === 'missed')
        .map((x) => {
          const skipped = x.missReason === 'paused' || x.missReason === 'stopped';
          return {
            on: x.dueOn,
            status: x.status === 'paid' ? ('paid' as const) : skipped ? ('paused' as const) : ('missed' as const),
            reason: x.status === 'missed' && !skipped ? ((x.missReason ?? 'failed') as 'cash' | 'failed' | 'wallet' | 'offline') : undefined,
            amountUsd: unitsToUsd(x.amountUnits ?? x.dueUnits ?? p.amountUnits, USDC_DECIMALS),
          };
        }),
    };
  });
}

// ---- The scheduler -------------------------------------------------------------

/** Turns payment days that have arrived (10:00 New York) into plan_payments rows, and advances each plan. */
async function createDuePayments() {
  const { date: today, minutes } = nyParts(new Date());
  const due = await db
    .select({ id: plans.id })
    .from(plans)
    .where(and(eq(plans.status, 'active'), lte(plans.nextRunOn, today)));
  for (const { id } of due) {
    await db.transaction(async (tx) => {
      const [p] = await tx.select().from(plans).where(and(eq(plans.id, id), eq(plans.status, 'active'))).for('update', { skipLocked: true });
      if (!p) return;
      let next = p.nextRunOn;
      while (next <= today) {
        if (next === today && minutes < RUN_AT_MINUTES) break;
        // A day that passed entirely without the server running is missed, never bought late.
        const late = next < today;
        await tx
          .insert(planPayments)
          .values({
            planId: p.id,
            dueOn: next,
            amountUnits: p.amountUnits,
            status: late ? 'missed' : 'due',
            missReason: late ? 'offline' : null,
            error: late ? 'Server was not running that day' : null,
          })
          .onConflictDoNothing();
        next = dueOnOrAfter(scheduleOf(p), addDays(next, 1));
      }
      if (next !== p.nextRunOn) await tx.update(plans).set({ nextRunOn: next, updatedAt: new Date() }).where(eq(plans.id, p.id));
    });
  }
}

/** Marks a 'due' payment as 'running' so only one worker attempts it. */
async function claim(id: string): Promise<boolean> {
  const rows = await db
    .update(planPayments)
    .set({ status: 'running', updatedAt: new Date() })
    .where(and(eq(planPayments.id, id), eq(planPayments.status, 'due')))
    .returning({ id: planPayments.id });
  return rows.length > 0;
}

async function setPayment(id: string, set: Partial<Pick<Payment, 'status' | 'attempts' | 'nextAttemptAt' | 'investmentId' | 'error' | 'missReason'>>) {
  await db
    .update(planPayments)
    .set({ ...set, updatedAt: new Date() })
    .where(eq(planPayments.id, id));
}

/** Try again in 2 hours, or give up if that would be past midnight New York after the payment day. */
async function retryOrMiss(p: Payment, error: string, reason: 'cash' | 'failed' | 'wallet') {
  const at = new Date(Date.now() + RETRY_MS);
  if (at >= nyMidnight(addDays(p.dueOn, 1))) await setPayment(p.id, { status: 'missed', missReason: reason, error });
  else await setPayment(p.id, { status: 'due', nextAttemptAt: at, error });
}

const attemptKey = (paymentId: string, n: number) => `plan-${paymentId}-${n}`;

/**
 * One attempt at a claimed ('running') payment. First settles the previous attempt's buy if there was one
 * (still on its way, landed, or interrupted by a restart), so a payment is never bought twice.
 */
async function attempt(paymentId: string) {
  const p = await db.query.planPayments.findFirst({ where: eq(planPayments.id, paymentId) });
  if (!p || p.status !== 'running') return;
  const plan = await db.query.plans.findFirst({ where: eq(plans.id, p.planId) });
  if (!plan) return;
  const [user] = await db.select().from(users).where(eq(users.id, plan.userId));

  try {
    // The previous attempt's buy, found by its key even if a restart lost the link.
    if (p.attempts > 0) {
      const prev = await findByKey(plan.userId, attemptKey(p.id, p.attempts));
      const last = prev && (await getInvestment(plan.userId, prev.id));
      if (last?.status === 'confirmed') return await setPayment(p.id, { status: 'paid', investmentId: last.id, error: null });
      if (last?.status === 'sent') return await setPayment(p.id, { status: 'due', investmentId: last.id, nextAttemptAt: new Date(Date.now() + RECHECK_MS) });
      // An attempt cut off before sending, more than 2 minutes ago, can no longer land (its blockhash expired).
      if (last?.status === 'pending' && !last.txHash) {
        if (Date.now() - last.createdAt.getTime() < 2 * 60_000) return await setPayment(p.id, { status: 'due', nextAttemptAt: new Date(Date.now() + RECHECK_MS) });
        await db.update(investments).set({ status: 'failed', error: 'Interrupted before sending', updatedAt: new Date() }).where(eq(investments.id, last.id));
      }
    }

    if (plan.status !== 'active') return await setPayment(p.id, { status: 'missed', missReason: plan.status, error: `Plan ${plan.status}` });
    if (!user?.walletId || !user.walletAddress || !user.signerAttachedAt) return await retryOrMiss(p, 'Wallet not set up for investing', 'wallet');

    const n = p.attempts + 1;
    await setPayment(p.id, { attempts: n });
    const inv = await createInvestment({
      userId: plan.userId,
      walletId: user.walletId,
      walletAddress: user.walletAddress,
      strategyId: plan.strategyId,
      amount: unitsToUsd(p.amountUnits ?? plan.amountUnits, USDC_DECIMALS),
      idempotencyKey: attemptKey(p.id, n),
      planPaymentId: p.id,
    });
    if (inv.status === 'confirmed') await setPayment(p.id, { status: 'paid', investmentId: inv.id, error: null });
    else if (inv.status === 'sent') await setPayment(p.id, { status: 'due', investmentId: inv.id, nextAttemptAt: new Date(Date.now() + RECHECK_MS) });
    else await retryOrMiss({ ...p, attempts: n }, inv.error ?? 'Buy failed', 'failed');
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (!(e instanceof InvestmentError)) console.error('[plans] payment attempt failed', p.id, message);
    await retryOrMiss(p, message.slice(0, 500), e instanceof InvestmentError && e.code === 'cash' ? 'cash' : 'failed');
  }
}

/** Attempts every payment whose time has come, one at a time (Titan's sandbox allows 1 request a second). */
async function runDuePayments() {
  const ready = await db
    .select({ id: planPayments.id })
    .from(planPayments)
    .where(and(eq(planPayments.status, 'due'), lte(planPayments.nextAttemptAt, new Date())))
    .orderBy(planPayments.nextAttemptAt)
    .limit(20);
  for (const { id } of ready) if (await claim(id)) await attempt(id);
}

/** Runs the scheduler now and then every minute. Payments left 'running' by a restart go back to 'due'. */
export async function startPlanScheduler() {
  await db.update(planPayments).set({ status: 'due', updatedAt: new Date() }).where(eq(planPayments.status, 'running'));
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try {
      await createDuePayments();
      await runDuePayments();
      // Buys and sales the network dropped: re-send them, or mark them failed once they can't land.
      if (env.SOLANA_CLUSTER === 'mainnet-beta') {
        await settleSentInvestments();
        await settleSentSales();
      }
      // Pushes for payments that just went through or were missed, and for plans cash won't cover tomorrow.
      await sendPlanNotifications().catch((e) => console.error('[push] plan notifications failed', e));
    } catch (err) {
      console.error('[plans] scheduler tick failed', err);
    } finally {
      busy = false;
    }
  };
  void tick();
  return setInterval(tick, 60_000);
}

/** For tests: what the scheduler would do at a given moment, without waiting for it. */
export const _internals = { nyParts, nyMidnight, createDuePayments, runDuePayments };
