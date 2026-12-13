import type { Schedule } from '@/api/plans';

/**
 * Route params shared by the amount, review and result screens. `once` = "1" for Invest once (no schedule);
 * `edit` = a plan id for Manage → Change; `key` is the idempotency key made when the slide is confirmed.
 */
export type SipParams = { fund: string; amount: string; every: string; day: string; once?: string; edit?: string; key?: string };

export function scheduleFromParams(p: Partial<SipParams>): Schedule {
  const day = Number(p.day) || 1;
  return p.every === 'month' ? { every: 'month', day } : { every: 'week', weekday: day };
}

/** At most this much in one buy, while buying is new (the server enforces it too). */
export const MAX_ONCE = 1000;

/** What a single buy is worth after a year at `ratePct` a year. */
export const onceProjection = (amount: number, ratePct: number) => amount * (1 + ratePct / 100);
