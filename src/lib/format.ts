const MINUS = '−';

/** $2,486.40 — balances and row amounts always show cents (CLAUDE.md). */
export function usd(amount: number) {
  return `$${Math.abs(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** $25 or $25.50 — amounts inside sentences, as the screens write them. */
export function usdShort(amount: number) {
  const whole = Number.isInteger(amount);
  return `$${Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** +$100.00 / −$50.00 (true minus sign, like the Activity screen). */
export function usdSigned(amount: number) {
  return `${amount < 0 ? MINUS : '+'}${usd(amount)}`;
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "Mon, 14 Dec" */
export const dayMonth = (d: Date) => `${DOW[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** "MON" */
export const dowUpper = (d: Date) => DOW[d.getDay()].toUpperCase();
/** "Fri" */
export const dow = (d: Date) => DOW[d.getDay()];
/** "9:00" */
export const time = (d: Date) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
export const monthLong = (d: Date) => MONTHS_LONG[d.getMonth()];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
export const sameDay = (a: Date, b: Date) => daysBetween(a, b) === 0;

/** Monday 00:00 of the week containing d. */
export function startOfWeek(d: Date) {
  const s = startOfDay(d);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}

/** "Good morning" / "Good afternoon" / "Good evening" */
export function greeting(now: Date) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}
