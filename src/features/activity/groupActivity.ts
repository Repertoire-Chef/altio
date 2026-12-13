import { monthLong, sameDay, startOfWeek, time, dayMonth } from '@/lib/format';
import type { ActivityItem, ActivityKind } from '@/api/activity';

export type Filter = 'all' | 'sip' | 'added' | 'withdrawn';

export const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'sip', label: 'SIP payments' },
  { key: 'added', label: 'Added' },
  { key: 'withdrawn', label: 'Withdrawn' },
];

const MATCH: Record<Filter, (k: ActivityKind) => boolean> = {
  all: () => true,
  sip: (k) => k === 'sip-paid',
  // Invest once shows under All only (the design's filters predate it).
  added: (k) => k === 'added',
  withdrawn: (k) => k === 'withdrawn',
};

/** Groups: THIS WEEK, LAST WEEK, then month name (DESIGN.md §6.5). */
export function groupActivity(items: ActivityItem[], filter: Filter, today: Date) {
  const thisWeek = startOfWeek(today).getTime();
  const lastWeek = thisWeek - 7 * 86_400_000;
  const groups: { title: string; items: ActivityItem[] }[] = [];
  for (const item of items.filter((i) => MATCH[filter](i.kind))) {
    const t = item.date.getTime();
    const title =
      t >= thisWeek ? 'THIS WEEK' : t >= lastWeek ? 'LAST WEEK' : monthLong(item.date).toUpperCase();
    const g = groups.at(-1);
    if (g?.title === title) g.items.push(item);
    else groups.push({ title, items: [item] });
  }
  return groups;
}

/** "Mon, 7 Dec · 9:00" today, otherwise "Thu, 3 Dec · USDC on Solana". */
export function activitySub(item: ActivityItem, today: Date) {
  const parts = [dayMonth(item.date)];
  if (sameDay(item.date, today)) parts.push(time(item.date));
  if (item.detail) parts.push(item.detail);
  return parts.join(' · ');
}
