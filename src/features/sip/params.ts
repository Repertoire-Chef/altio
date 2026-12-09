import type { Schedule } from '@/mock/funds';

/** Route params shared by the review and result screens. */
export type SipParams = { fund: string; amount: string; every: string; day: string };

export function scheduleFromParams(p: Partial<SipParams>): Schedule {
  const day = Number(p.day) || 1;
  return p.every === 'month' ? { every: 'month', day } : { every: 'week', weekday: day };
}
