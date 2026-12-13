import { and, desc, eq, gt, inArray, isNull, ne } from 'drizzle-orm';
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';

import { usdcBalanceUnits } from './balance';
import { db } from './db';
import { deposits, investments, notifications, planPayments, plans, pushTokens, sales, strategies, users } from './db/schema';
import { syncDeposits } from './deposits';
import { addDays, nyToday } from './plans';
import { reasonOf } from './sales';
import { USDC_DECIMALS } from './solana';

/**
 * Push notifications (Expo push service → FCM on Android) and the in-app Alerts list (DESIGN.md §6.11).
 * - The app saves its Expo push token after sign-in (POST /push-tokens) and removes it on sign-out.
 * - Each scheduler tick, `sendNotifications` looks for events: plan payments paid or missed, plans due tomorrow that
 *   cash won't cover (from 18:00 New York the day before), deposits that landed, and one-time buys/sales that failed.
 * - Each event is written to `notifications` under a unique key before it is sent, so it goes out at most once. That
 *   table is also the Alerts list; a kind the user switched off in Profile is listed but not pushed ("muted").
 */

/** DESIGN.md §6.11: every word a user sees in a notification. */
const COPY = {
  paid: (amount: string, fund: string) => ({ title: 'Paid', body: `${amount} into ${fund}` }),
  missed: (amount: string, fund: string, reason: MissReason) => ({ title: 'Payment missed', body: MISSED_BODY[reason](amount, fund) }),
  lowcash: (short: string, funds: string) => ({ title: 'Low cash for tomorrow', body: `Add ${short} for ${funds}` }),
  money: (amount: string) => ({ title: 'Money arrived', body: `${amount} added to your cash` }),
  buyfail: (reason: FailReason) => ({ title: 'Couldn’t buy', body: BUY_FAILURE[reason] }),
  sellfail: (reason: FailReason) => ({ title: 'Couldn’t sell', body: SELL_FAILURE[reason] }),
};
const MISSED_BODY = {
  cash: (amount: string, fund: string) => `${amount} into ${fund} · not enough cash`,
  failed: (amount: string, fund: string) => `${amount} into ${fund} · couldn’t buy. Cash is safe.`,
  wallet: () => 'Open the app to finish setup',
  offline: () => 'Our side had a problem. Cash is safe.',
} as const;
type MissReason = keyof typeof MISSED_BODY;
/** §6.8 reason lines (same as the app's SALE_FAILURE). */
const SELL_FAILURE = {
  price: 'Price moved too fast. Try again.',
  liquidity: 'Not enough buyers now. Try a smaller amount.',
  network: 'Network busy. Try again in a minute.',
  other: 'Something went wrong. Try again.',
} as const;
// PLACEHOLDER: §6.8 only has sell lines; "sellers" on a buy is ours until the designer confirms.
const BUY_FAILURE = { ...SELL_FAILURE, liquidity: 'Not enough sellers now. Try a smaller amount.' } as const;
type FailReason = keyof typeof SELL_FAILURE;

/** Where a tap goes (§6.11). */
const missedUrl = (reason: MissReason, fundId: string) =>
  reason === 'cash' ? '/add-money' : reason === 'wallet' ? '/' : `/sip/manage?fund=${encodeURIComponent(fundId)}`;

/** Android channels made by the app (src/notifications/push.ts): "Paid" goes on the silent one. */
const CHANNEL = { paid: 'quiet' } as Partial<Record<Kind, string>>;
/** Shown only when the app is closed (the app hides these while it's open: the result screen already says so). */
const ONLY_WHEN_CLOSED: Kind[] = ['buyfail', 'sellfail'];

/** Low-cash alerts go out from this time (New York) on the day before a payment. */
const LOWCASH_FROM_MINUTES = 18 * 60;
/** Only events this recent are announced, so a first run or a restart never sends a backlog. */
const RECENT_MS = 6 * 60 * 60_000;
/** A failed one-time buy/sale is only worth a push right after the slide. */
const RECENT_TRADE_MS = 30 * 60_000;
/** The Alerts list shows this far back. */
const ALERTS_DAYS = 30;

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

type Kind = (typeof notifications.$inferSelect)['kind'];
type Notice = { userId: string; key: string; kind: Kind; title: string; body: string; url?: string };

/** Which Profile switch a kind follows; kinds not listed are always pushed. */
function pushAllowed(kind: Kind, prefs: { notifyMissed: boolean; notifyPaid: boolean; notifyMoney: boolean }) {
  if (kind === 'paid') return prefs.notifyPaid;
  if (kind === 'money') return prefs.notifyMoney;
  if (kind === 'missed' || kind === 'lowcash' || kind === 'buyfail' || kind === 'sellfail') return prefs.notifyMissed;
  return true;
}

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

  const prefs = await db.query.users.findFirst({ where: eq(users.id, n.userId), columns: { notifyMissed: true, notifyPaid: true, notifyMoney: true } });
  if (prefs && !pushAllowed(n.kind, prefs)) {
    await db.update(notifications).set({ status: 'muted' }).where(eq(notifications.id, row.id));
    return true;
  }

  const tokens = (await db.select({ token: pushTokens.token }).from(pushTokens).where(eq(pushTokens.userId, n.userId))).map((t) => t.token);
  if (!tokens.length) {
    await db.update(notifications).set({ status: 'failed', error: 'No devices' }).where(eq(notifications.id, row.id));
    return true;
  }

  const messages: ExpoPushMessage[] = tokens.map((to) => ({
    to,
    title: n.title,
    body: n.body,
    sound: CHANNEL[n.kind] === 'quiet' ? null : 'default',
    channelId: CHANNEL[n.kind] ?? 'default',
    data: { url: n.url ?? null, notificationId: row.id, onlyWhenClosed: ONLY_WHEN_CLOSED.includes(n.kind) },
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

/** One pass over events worth a push. Safe to run every tick: each event is sent once. */
export async function sendNotifications() {
  for (const [name, pass] of [
    ['plan payments', paidAndMissed],
    ['low cash', lowCashTomorrow],
    ['deposits', moneyArrived],
    ['failed buys and sales', failedTrades],
  ] as const) {
    await pass().catch((e) => console.error(`[push] ${name} failed`, e));
  }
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
    if (r.status === 'paid') {
      const url = `/sip/manage?fund=${encodeURIComponent(r.fundId)}`;
      await notify({ userId: r.userId, key: `paid:${r.id}`, kind: 'paid', url, ...COPY.paid(amount, r.fund) });
    } else if (r.missReason && r.missReason in MISSED_BODY) {
      // Paused / stopped plans skip payments on purpose: no notification for those.
      const reason = r.missReason as MissReason;
      await notify({ userId: r.userId, key: `missed:${r.id}`, kind: 'missed', url: missedUrl(reason, r.fundId), ...COPY.missed(amount, r.fund, reason) });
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
    await notify({ userId, key, kind: 'lowcash', url: '/add-money', ...COPY.lowcash(money(u.units - cash), funds) });
  }
}

/**
 * "Money arrived": reads new deposits from the chain for every user with a wallet (cheap when nothing is new; at most
 * once per 30 s per user), then announces deposits that landed recently.
 */
async function moneyArrived() {
  const since = new Date(Date.now() - RECENT_MS);
  const withWallet = await db.select({ id: users.id, wallet: users.walletAddress }).from(users).where(ne(users.walletAddress, ''));
  for (const u of withWallet) {
    if (u.wallet) await syncDeposits(u.id, u.wallet).catch((e) => console.warn('[push] deposit sync failed', u.id, e instanceof Error ? e.message : e));
  }
  const fresh = await db
    .select({ id: deposits.id, userId: deposits.userId, units: deposits.amountUnits })
    .from(deposits)
    .where(and(gt(deposits.at, since), gt(deposits.createdAt, since)));
  for (const d of fresh) await notify({ userId: d.userId, key: `money:${d.id}`, kind: 'money', url: '/activity', ...COPY.money(money(d.units)) });
}

/** One-time buys and sales that failed (SIP payments are announced as missed payments instead). */
async function failedTrades() {
  const since = new Date(Date.now() - RECENT_TRADE_MS);
  const buys = await db
    .select({ id: investments.id, userId: investments.userId, fundId: investments.strategyId, error: investments.error })
    .from(investments)
    .where(and(eq(investments.status, 'failed'), isNull(investments.planPaymentId), gt(investments.updatedAt, since)));
  for (const b of buys) {
    const reason = reasonOf(b.error ?? '', b.error?.startsWith('titan: '));
    await notify({ userId: b.userId, key: `buyfail:${b.id}`, kind: 'buyfail', url: `/fund/${encodeURIComponent(b.fundId)}`, ...COPY.buyfail(reason) });
  }
  const sold = await db
    .select({ id: sales.id, userId: sales.userId, fundId: sales.strategyId, reason: sales.reason })
    .from(sales)
    .where(and(eq(sales.status, 'failed'), gt(sales.updatedAt, since)));
  for (const x of sold) {
    await notify({ userId: x.userId, key: `sellfail:${x.id}`, kind: 'sellfail', url: `/fund/${encodeURIComponent(x.fundId)}`, ...COPY.sellfail(x.reason ?? 'other') });
  }
}

// ---- Alerts list and settings ------------------------------------------------

export type AlertKind = Exclude<Kind, 'test'>;

/** The Alerts screen: last 30 days, newest first. */
export async function listAlerts(userId: string) {
  const since = new Date(Date.now() - ALERTS_DAYS * 86_400_000);
  const rows = await db
    .select({ id: notifications.id, kind: notifications.kind, title: notifications.title, body: notifications.body, url: notifications.url, at: notifications.createdAt, readAt: notifications.readAt })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), ne(notifications.kind, 'test'), gt(notifications.createdAt, since)))
    .orderBy(desc(notifications.createdAt))
    .limit(200);
  return rows.map((r) => ({ id: r.id, kind: r.kind as AlertKind, title: r.title, body: r.body, url: r.url, at: r.at.toISOString(), read: r.readAt !== null }));
}

/** Marks one alert (a tapped push) or all of them (Alerts opened) as read. */
export async function markRead(userId: string, id?: string) {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt), id ? eq(notifications.id, id) : undefined));
}

export async function getSettings(userId: string) {
  const u = await db.query.users.findFirst({ where: eq(users.id, userId), columns: { notifyMissed: true, notifyPaid: true, notifyMoney: true } });
  return { missed: u?.notifyMissed ?? true, paid: u?.notifyPaid ?? true, money: u?.notifyMoney ?? true };
}

export async function updateSettings(userId: string, s: Partial<{ missed: boolean; paid: boolean; money: boolean }>) {
  const set: Partial<typeof users.$inferInsert> = { updatedAt: new Date() };
  if (s.missed !== undefined) set.notifyMissed = s.missed;
  if (s.paid !== undefined) set.notifyPaid = s.paid;
  if (s.money !== undefined) set.notifyMoney = s.money;
  await db.update(users).set(set).where(eq(users.id, userId));
  return getSettings(userId);
}
