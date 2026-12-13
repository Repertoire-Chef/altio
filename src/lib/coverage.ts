import type { UpcomingPayment } from '@/api/activity';

import { daysBetween, dayMonth, dow, usdShort } from './format';

export type CoveredPayment = UpcomingPayment & { covered: boolean; shortBy: number };

/** Walk upcoming payments in order, paying each from cash while it lasts. */
export function coverPayments(cash: number, payments: UpcomingPayment[]): CoveredPayment[] {
  let left = cash;
  return payments.map((p) => {
    const covered = left >= p.amount;
    const shortBy = covered ? 0 : p.amount - Math.max(0, left);
    left -= p.amount;
    return { ...p, covered, shortBy };
  });
}

/** Note beside "Cash for SIPs", e.g. "Covers Fri · short $25 for Mon". */
export function coverageNote(rows: CoveredPayment[]) {
  const firstShort = rows.find((r) => !r.covered);
  if (!firstShort) return 'Covers the next 2 weeks';
  // Weekdays alone ("Covers Mon · short $5 for Mon") are ambiguous when two payments share one: add the date.
  const days = rows.map((r) => dow(r.date));
  const label = new Set(days).size < days.length ? (d: Date) => `${dow(d)} ${d.getDate()}` : dow;
  const covered = rows.filter((r) => r.covered).map((r) => label(r.date));
  const short = `short ${usdShort(firstShort.shortBy)} for ${label(firstShort.date)}`;
  return covered.length ? `Covers ${covered.join(', ')} · ${short}` : `Short ${usdShort(firstShort.shortBy)} for ${label(firstShort.date)}`;
}

/** Copy for the black low-cash warning, or null when cash covers everything. */
export function lowCashWarning(rows: CoveredPayment[]) {
  const s = rows.find((r) => !r.covered);
  if (!s) return null;
  return {
    title: `Add ${usdShort(s.shortBy)} before ${dayMonth(s.date)}`,
    body: `Your cash won’t cover the ${usdShort(s.amount)} ${s.fund} payment. If it’s short, that week is skipped.`,
  };
}

export const inDays = (today: Date, date: Date) => {
  const n = daysBetween(today, date);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`;
};
