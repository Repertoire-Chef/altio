import { and, eq, gt, inArray } from 'drizzle-orm';
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';

import { usdcBalanceUnits } from './balance';
import { db } from './db';
import { notifications, planPayments, plans, pushTokens, strategies, users } from './db/schema';
import { addDays, nyToday } from './plans';
import { USDC_DECIMALS } from './solana';

/**
 * Push notifications (Expo push service → FCM on Android).
 * - The app saves its Expo push token after sign-in (POST /push-tokens) and removes it on sign-out.
 * - Each scheduler tick, `sendPlanNotifications` looks for events: a plan payment that went through or was missed,
 *   and plans due tomorrow that cash won't cover (sent from 18:00 New York the day before).
 * - Each event is written to `notifications` under a unique key before it is sent, so it goes out at most once.
 */

// PLACEHOLDER COPY — waiting on the designer. Every word a user sees in a notification is here.
const COPY = {
  paid: (amount: string, fund: string) => ({ title: 'Payment done', body: `${amount} went into ${fund}.` }),
  missed: (amount: string, fund: string, reason: MissReason) => ({
    title: 'Payment missed',
    body: `Your ${amount} ${fund} payment didn’t go through: ${MISS_REASON[reason]}.`,
  }),
  lowcash: (amount: string, funds: string, cash: string) => ({
    title: 'Add money for tomorrow',
    body: `Tomorrow’s ${amount} into ${funds} needs more cash. You have ${cash}.`,
  }),
};
const MISS_REASON = {
  cash: 'not enough cash',
  failed: 'the buy didn’t go through',
  wallet: 'your wallet wasn’t ready',
  offline: 'our service was down',
} as const;
type MissReason = keyof typeof MISS_REASON;

/** Low-cash alerts go out from this time (New York) on the day before a payment. */
const LOWCASH_FROM_MINUTES = 18 * 60;
/** Only payments that changed this recently are announced, so turning notifications on never sends a backlog. */
const RECENT_MS = 6 * 60 * 60_000;

const expo = new Expo();

/** "$10" or "$10.50". */
function money(units: bigint) {
  const cents = Number((units * 100n) / 10n ** BigInt(USDC_DECIMALS));
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}

// ---- Tokens ----------------------------------------------------------------

export class PushTokenError extends Error {}

/** Saves (or moves to this user) a device's Expo push token. */
export async function saveToken(userId: string, token: string, platform: 'android' | 'ios') {
  if (!Expo.isExpoPushToken(token)) throw new PushTokenError('Not an Expo push token');
  await db
    .insert(pushTokens)
    .values({ token, userId, platform })
    .onConflictDoUpdate({ target: pushTokens.token, set: { userId, platform, updatedAt: new Date() } });
}

export async function deleteToken(userId: string, token: string) {
  await db.delete(pushTokens).where(and(eq(pushTokens.token, token), eq(pushTokens.userId, userId)));
}

// ---- Sending ---------------------------------------------------------------

type Notice = { userId: string; key: string; kind: 'paid' | 'missed' | 'lowcash' | 'test'; title: string; body: string; url?: string };

/**
 * Records the notice under its key and sends it to all of the user's devices. Returns false if the key was already
 * used (sent before). A device Expo reports as gone has its token deleted.
 */
export async function notify(n: Notice): Promise<boolean> {
  const [row] = await db
    .insert(notifications)
    .values({ userId: n.userId, key: n.key, kind: n.kind, title: n.title, body: n.body, url: n.url })
    .onConflictDoNothing()
    .returning({ id: notifications.id });
  if (!row) return false;

  const tokens = (await db.select({ token: pushTokens.token }).from(pushTokens).where(eq(pushTokens.userId, n.userId))).map((t) => t.token);
  if (!tokens.length) {
    await db.update(notifications).set({ status: 'failed', error: 'No devices' }).where(eq(notifications.id, row.id));
    return true;
  }

  const messages: ExpoPushMessage[] = tokens.map((to) => ({
    to,
    title: n.title,
    body: n.body,
    sound: 'default',
    channelId: 'default',
    data: { url: n.url ?? null, notificationId: row.id },
  }));
  const errors: string[] = [];
  for (const chunk of expo.chunkPushNotifications(messages)) {
    try {
      const tickets = await expo.sendPushNotificationsAsync(chunk);
      for (const [i, t] of tickets.entries()) {
        if (t.status === 'ok') continue;
        errors.push(t.message);
        const to = chunk[i]?.to;
        if (t.details?.error === 'DeviceNotRegistered' && typeof to === 'string') await db.delete(pushTokens).where(eq(pushTokens.token, to));
      }
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  const allFailed = errors.length >= tokens.length;
  await db
    .update(notifications)
    .set({ status: allFailed ? 'failed' : 'sent', error: errors.length ? errors.join('; ').slice(0, 500) : null, sentAt: new Date() })
    .where(eq(notifications.id, row.id));
  if (errors.length) console.warn('[push]', n.key, errors.join('; '));
  return true;
}

// ---- Plan events -------------------------------------------------------------

/** One pass over plan events worth a push. Safe to run every tick: each event is sent once. */
export async function sendPlanNotifications() {
  await paidAndMissed();
  await lowCashTomorrow();
}

async function paidAndMissed() {
  const since = new Date(Date.now() - RECENT_MS);
  const rows = await db
    .select({
      id: planPayments.id,
      status: planPayments.status,
      missReason: planPayments.missReason,
      units: planPayments.amountUnits,
      planUnits: plans.amountUnits,
      userId: plans.userId,
      fundId: plans.strategyId,
      fund: strategies.name,
    })
    .from(planPayments)
    .innerJoin(plans, eq(plans.id, planPayments.planId))
    .innerJoin(strategies, eq(strategies.id, plans.strategyId))
    .where(and(inArray(planPayments.status, ['paid', 'missed']), gt(planPayments.updatedAt, since)));

  for (const r of rows) {
    const amount = money(r.units ?? r.planUnits);
    const url = `/sip/manage?fund=${encodeURIComponent(r.fundId)}`;
    if (r.status === 'paid') {
      await notify({ userId: r.userId, key: `paid:${r.id}`, kind: 'paid', url, ...COPY.paid(amount, r.fund) });
    } else if (r.missReason && r.missReason in MISS_REASON) {
      // Paused / stopped plans skip payments on purpose: no notification for those.
      await notify({ userId: r.userId, key: `missed:${r.id}`, kind: 'missed', url, ...COPY.missed(amount, r.fund, r.missReason as MissReason) });
    }
  }
}

async function lowCashTomorrow() {
  const now = new Date();
  const minutes = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
    .formatToParts(now)
    .reduce((m, p) => (p.type === 'hour' ? m + Number(p.value) * 60 : p.type === 'minute' ? m + Number(p.value) : m), 0));
  if (minutes < LOWCASH_FROM_MINUTES) return;
  const tomorrow = addDays(nyToday(now), 1);

  const due = await db
    .select({ userId: plans.userId, units: plans.amountUnits, fund: strategies.name, wallet: users.walletAddress })
    .from(plans)
    .innerJoin(strategies, eq(strategies.id, plans.strategyId))
    .innerJoin(users, eq(users.id, plans.userId))
    .where(and(eq(plans.status, 'active'), eq(plans.nextRunOn, tomorrow)));

  const byUser = new Map<string, { wallet: string | null; units: bigint; funds: string[] }>();
  for (const d of due) {
    const u = byUser.get(d.userId) ?? { wallet: d.wallet, units: 0n, funds: [] };
    u.units += d.units;
    u.funds.push(d.fund);
    byUser.set(d.userId, u);
  }

  for (const [userId, u] of byUser) {
    const key = `lowcash:${userId}:${tomorrow}`;
    const [already] = await db.select({ id: notifications.id }).from(notifications).where(eq(notifications.key, key));
    if (already || !u.wallet) continue;
    let cash: bigint;
    try {
      cash = await usdcBalanceUnits(u.wallet);
    } catch (e) {
      console.warn('[push] low-cash balance read failed', userId, e instanceof Error ? e.message : e);
      continue;
    }
    if (cash >= u.units) continue;
    const funds = u.funds.length > 1 ? `${u.funds.slice(0, -1).join(', ')} and ${u.funds.at(-1)}` : (u.funds[0] ?? '');
    await notify({ userId, key, kind: 'lowcash', url: '/add-money', ...COPY.lowcash(money(u.units), funds, money(cash)) });
  }
}
