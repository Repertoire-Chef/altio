import type { Alert } from '../../../shared/api';
import { daysBetween, dayMonthShort, dow, monthLong, startOfWeek, time12 } from '@/lib/format';

/** TODAY, YESTERDAY, THIS WEEK (§6.11); older alerts (up to 30 days) use Activity's LAST WEEK / month labels. */
export function groupAlerts(alerts: Alert[], today: Date) {
  const thisWeek = startOfWeek(today).getTime();
  const lastWeek = thisWeek - 7 * 86_400_000;
  const groups: { title: string; items: Alert[] }[] = [];
  for (const a of alerts) {
    const d = new Date(a.at);
    const ago = daysBetween(d, today);
    const t = d.getTime();
    const title =
      ago === 0 ? 'TODAY' : ago === 1 ? 'YESTERDAY' : t >= thisWeek ? 'THIS WEEK' : t >= lastWeek ? 'LAST WEEK' : monthLong(d).toUpperCase();
    const g = groups.at(-1);
    if (g?.title === title) g.items.push(a);
    else groups.push({ title, items: [a] });
  }
  return groups;
}

/** "9:02 AM" today and yesterday, the weekday this week, else "3 Dec". */
export function alertTime(at: string, today: Date) {
  const d = new Date(at);
  const ago = daysBetween(d, today);
  if (ago <= 1) return time12(d);
  if (d.getTime() >= startOfWeek(today).getTime()) return dow(d);
  return dayMonthShort(d);
}
