import { dayMonth, dayMonthShort, dowLong, ordinal, usdShort } from '@/lib/format';
import type { Holding } from '@/api/holdings';
import type { Schedule, Sip } from '@/api/plans';

/** "$50 every Monday" / "$200 on the 20th" */
export function scheduleText(amount: number, s: Schedule) {
  return s.every === 'week' ? `${usdShort(amount)} every ${dowLong(s.weekday)}` : `${usdShort(amount)} on the ${ordinal(s.day)}`;
}

export type PaymentRow = { key: string; date: Date; label: string; amount: number; missed: boolean };

/**
 * The fund page's payments list, newest first: every buy (SIP payments and Invest once) and the SIP's missed days.
 * "Invested once" and "Missed" are placeholder copy (the design only shows SIP payments, "Paid" / "Skipped by you").
 */
export function paymentRows(holding: Holding | undefined, sip: Sip | undefined): PaymentRow[] {
  const rows: PaymentRow[] = (holding?.buys ?? []).map((b) => ({
    key: b.id,
    date: b.date,
    label: b.kind === 'sip' ? 'Paid' : 'Invested once',
    amount: b.amount,
    missed: false,
  }));
  for (const d of sip?.skipped ?? []) rows.push({ key: `missed-${d.toISOString()}`, date: d, label: 'Missed', amount: sip!.amount, missed: true });
  return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** "11 weeks · since 21 Sep · 10 paid, 1 missed" (only payment days that have come). */
export function historyLine(sip: Sip) {
  const paid = sip.paid.length;
  const missed = sip.skipped.length;
  const all = paid + missed;
  const unit = sip.schedule.every === 'week' ? 'week' : 'month';
  const parts = [`${all} ${unit}${all === 1 ? '' : 's'}`, `since ${dayMonthShort(sip.since)}`];
  parts.push(missed ? `${paid} paid, ${missed} missed` : `${paid} paid`);
  return parts.join(' · ');
}

/** "Next payment Fri, 11 Dec · in 4 days" */
export function nextLine(sip: Sip, today: Date) {
  const days = Math.round((startOfDay(sip.next) - startOfDay(today)) / 86_400_000);
  const when = days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
  return `Next payment ${dayMonth(sip.next)} · ${when}`;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

// ---- "Estimate earnings" (Fund-*.dc.html calc(), DESIGN.md §6.6) ------------------

export type EstimateMode = 'week' | 'month';
export type EstimatePeriod = '6M' | '1Y' | '3Y' | '5Y';

/** Amount stepper per mode; the middle step is the default (switching mode resets to it). */
export const ESTIMATE_STEPS: Record<EstimateMode, number[]> = {
  week: [10, 25, 50, 100, 250],
  month: [50, 100, 250, 500, 1000],
};
export const ESTIMATE_DEFAULT_STEP = 2;

export const ESTIMATE_PERIODS: { key: EstimatePeriod; years: number; inWords: string; ticks: string[] }[] = [
  { key: '6M', years: 0.5, inWords: 'in 6 months', ticks: ['Now', '2 mo', '4 mo', '6 mo'] },
  { key: '1Y', years: 1, inWords: 'in 1 year', ticks: ['Now', '3 mo', '6 mo', '9 mo', '1 yr'] },
  { key: '3Y', years: 3, inWords: 'in 3 years', ticks: ['Now', '1 yr', '2 yr', '3 yr'] },
  { key: '5Y', years: 5, inWords: 'in 5 years', ticks: ['Now', '1 yr', '2 yr', '3 yr', '4 yr', '5 yr'] },
];

/** Rounds up to 1, 2, 3, 4, 5, 6 or 8 × 10ⁿ ($3K, $20K, $100K): the top of the chart's scale. */
export function niceCeil(x: number) {
  if (x <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(x)));
  for (const m of [1, 2, 3, 4, 5, 6, 8, 10]) if (m * e >= x) return m * e;
  return 10 * e;
}

/**
 * A payment every week or month for `years`, each compounding at `ratePct` a year from when it was paid.
 * 12 points; point i is the value and the money put in after (i + 1)/12 of the period. The last is the total.
 * `axisMax` = total × 1.04 rounded up to a friendly number.
 */
export function estimate(mode: EstimateMode, amount: number, years: number, ratePct: number) {
  const rate = ratePct / 100;
  const dt = mode === 'week' ? 1 / 52 : 1 / 12;
  const at = (t: number) => {
    const n = Math.max(1, Math.floor(t / dt + 1e-9));
    let v = 0;
    for (let k = 0; k < n; k++) v += amount * Math.pow(1 + rate, t - k * dt);
    return { value: v, invested: amount * n };
  };
  const points = Array.from({ length: 12 }, (_, i) => at((years * (i + 1)) / 12));
  const { value: total, invested } = points[11];
  // With a negative rate the money put in is the tallest thing on the chart, so the scale covers it.
  return { total, invested, earnings: total - invested, points, axisMax: niceCeil(Math.max(total, invested) * 1.04) };
}

// ---- "Your value" sample chart ------------------------------------------------

export type ChartRange = '1M' | '6M' | '1Y' | 'All';
export const CHART_RANGES: ChartRange[] = ['1M', '6M', '1Y', 'All'];
const RANGE_DAYS: Record<ChartRange, number> = { '1M': 31, '6M': 183, '1Y': 365, All: Infinity };

/**
 * Deterministic sample series: one step per payment (as many as `putIn`
 * covers), wiggling in between and ending at today's value.
 */
export type SeriesInput = { fundId: string; value: number; putIn: number; amount: number; every: 'week' | 'month' };

export function sampleValueSeries(sip: SeriesInput, today: Date, range: ChartRange) {
  let seed = sip.fundId.split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const n = Math.max(2, Math.round(sip.putIn / sip.amount));
  const gapMs = (sip.every === 'week' ? 7 : 30.4) * 86_400_000;
  const end = today.getTime();
  const first = end - n * gapMs;
  const raw: { t: number; v: number }[] = [];
  let value = 0;
  for (let i = 0; i < n; i++) {
    value += sip.amount;
    for (let s = 0; s < 5; s++) {
      if (s > 0) value *= 1 + (rand() - 0.4) * 0.01;
      raw.push({ t: first + (i + s / 5) * gapMs, v: value });
    }
  }
  raw.push({ t: end, v: value });
  const scale = sip.value / value;
  const points = raw.map((p) => ({ t: p.t, v: p.v * scale }));
  const start = end - RANGE_DAYS[range] * 86_400_000;
  const shown = points.filter((p) => p.t >= start);
  return shown.length > 1 ? shown : points.slice(-2);
}

// ---- Start a SIP: schedule choice ------------------------------------------------

export const WEEKDAYS = [1, 2, 3, 4, 5]; // Mon–Fri
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const weekdayShort = (d: number) => SHORT[d];

/** First payment on or after today. */
export function firstPayment(s: Schedule, today: Date) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (s.every === 'week') {
    t.setDate(t.getDate() + ((s.weekday - t.getDay() + 7) % 7));
    return t;
  }
  if (s.day < t.getDate()) t.setMonth(t.getMonth() + 1);
  t.setDate(s.day);
  return t;
}

/** "Mon, 7 Dec" for weekly, "20 Dec" for monthly (as the screens write it). */
export const firstPaymentText = (s: Schedule, today: Date) =>
  s.every === 'week' ? dayMonth(firstPayment(s, today)) : dayMonthShort(firstPayment(s, today));

/** Amount screen pill: "Weekly on Monday" / "Monthly on the 20th". */
export const scheduleChoice = (s: Schedule) =>
  s.every === 'week' ? `Weekly on ${dowLong(s.weekday)}` : `Monthly on the ${ordinal(s.day)}`;

/** Review row: "Every Monday" / "20th of every month". */
export const scheduleShort = (s: Schedule) =>
  s.every === 'week' ? `Every ${dowLong(s.weekday)}` : `${ordinal(s.day)} of every month`;

/** Result text: "$50 every Monday" / "$200 on the 20th of every month". */
export const scheduleSentence = (amount: number, s: Schedule) =>
  s.every === 'week' ? `${usdShort(amount)} every ${dowLong(s.weekday)}` : `${usdShort(amount)} on the ${ordinal(s.day)} of every month`;

/** Value after a year of payments at `ratePct` a year (SIP-Amount.dc.html). */
export function yearProjection(amount: number, s: Schedule, ratePct: number) {
  const per = s.every === 'week' ? 52 : 12;
  let v = 0;
  for (let k = 0; k < per; k++) v += amount * Math.pow(1 + ratePct / 100, (per - k) / per);
  return v;
}

export const MIN_SIP = 10;
