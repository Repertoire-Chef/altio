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
/** "9:02 AM" (Alerts) */
export const time12 = (d: Date) =>
  `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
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

const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** "Monday" */
export const dowLong = (weekday: number) => DOW_LONG[weekday];
/** "21 Sep" */
export const dayMonthShort = (d: Date) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
/** 1st, 2nd, 3rd, 20th, 21st */
export function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
}
/** $1K, $5K, $10K, $250 — compact amounts on the estimate stepper. */
export function usdCompact(n: number) {
  return n >= 1000 ? `$${(n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })}K` : `$${n}`;
}
/** $2,679 — whole dollars for estimates. */
export const usdWhole = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
/** 100.00 USDC — 1 USDC = $1, shown with 2 decimals. */
export const usdc = (n: number) =>
  `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDC`;

/** 7.45% / −12.1% (true minus sign). `digits` decimals. */
export const pct = (n: number, digits = 2) =>
  `${n < 0 ? MINUS : ''}${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}%`;

/**
 * Pool and vault sizes as the group pages write them: $26.7M, $2.56M, $0.90M, $46.7K
 * (3 significant figures from $1M up; under $1M in millions down to $100K, then thousands).
 */
export function usdSize(n: number) {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toPrecision(3)}M`;
  if (n >= 100_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}
