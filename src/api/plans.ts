import { useQuery } from '@tanstack/react-query';

import type { CreatePlanRequest, PlanResponse, UpdatePlanRequest } from '../../shared/api';
import { ApiRequestError, useApi } from '@/api/client';

/**
 * The user's SIPs, from the server (GET /plans). Payments run at 10:00 New York time; dates come back as New York
 * dates and are shown as plain calendar days.
 */

/** As the screens use it: weekday is 1 = Monday … 5 = Friday (JavaScript's getDay()). */
export type Schedule = { every: 'week'; weekday: number } | { every: 'month'; day: number };

export type Sip = {
  id: string;
  fundId: string;
  amount: number;
  schedule: Schedule;
  status: 'active' | 'paused';
  /** While paused: the day it was paused. */
  pausedOn?: Date;
  /** What the paid payments are worth now, and what they cost. */
  value: number;
  putIn: number;
  /** First payment day. */
  since: Date;
  /** Payment days that were paid, and those that were missed. */
  paid: Date[];
  skipped: Date[];
  /** Next payment day (the first one, until it has run). While paused, the last known one. */
  next: Date;
  /** Loops only: room before auto-close, %. Loops aren't plans yet. */
  roomLeft?: number;
  /** Payment days that have happened, oldest first: paid, missed (with why), or skipped while paused. */
  payments: SipPayment[];
};

export type SipPayment = {
  date: Date;
  status: 'paid' | 'missed' | 'paused';
  reason?: 'cash' | 'failed' | 'wallet' | 'offline';
  amount: number;
};

/** "2026-12-14" → that calendar day at local midnight (the day is what matters, not the time zone). */
export const parseDay = (d: string) => {
  const [y, m, day] = d.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, day);
};

export const toPlanSchedule = (s: Schedule): CreatePlanRequest['schedule'] =>
  s.every === 'week' ? { every: 'week', day: s.weekday } : { every: 'month', day: s.day };

function toSip(p: PlanResponse): Sip {
  const since = parseDay(p.startedOn);
  return {
    id: p.id,
    fundId: p.strategyId,
    amount: Number(p.amountUsd),
    schedule: p.schedule.every === 'week' ? { every: 'week', weekday: p.schedule.day } : { every: 'month', day: p.schedule.day },
    status: p.status,
    pausedOn: p.pausedOn ? parseDay(p.pausedOn) : undefined,
    value: Number(p.valueUsd),
    putIn: Number(p.putInUsd),
    since,
    paid: p.paidOn.map(parseDay),
    skipped: p.missedOn.map(parseDay),
    next: p.nextPaymentOn ? parseDay(p.nextPaymentOn) : since,
    payments: (p.payments ?? []).map((x) => ({ date: parseDay(x.on), status: x.status, reason: x.reason, amount: Number(x.amountUsd) })),
  };
}

export function usePlans() {
  const request = useApi();
  return useQuery({ queryKey: ['plans'], queryFn: () => request<PlanResponse[]>('/plans') });
}

const NONE: Sip[] = [];

/** The user's open SIPs (empty until loaded). */
export function useSips(): Sip[] {
  const { data } = usePlans();
  return data ? data.map(toSip) : NONE;
}

export function useSip(fundId: string): Sip | undefined {
  return useSips().find((s) => s.fundId === fundId);
}

/**
 * Starts a SIP. If the first payment is today it's bought before this returns (up to ~35 s). A dropped
 * connection is retried with the same key (the server returns the first attempt); a refusal is not retried.
 */
export async function startPlan(request: ReturnType<typeof useApi>, input: CreatePlanRequest): Promise<PlanResponse> {
  const body = JSON.stringify(input);
  for (let attempt = 0; ; attempt++) {
    try {
      return await request<PlanResponse>('/plans', { method: 'POST', body });
    } catch (e) {
      if (e instanceof ApiRequestError || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

/** Manage: pause, resume or stop a plan. */
export function planAction(request: ReturnType<typeof useApi>, id: string, action: 'pause' | 'resume' | 'stop') {
  return request<PlanResponse>(`/plans/${id}/${action}`, { method: 'POST' });
}

/** Manage → Change: a new amount and/or schedule, from the next payment. */
export function updatePlan(request: ReturnType<typeof useApi>, id: string, input: UpdatePlanRequest) {
  return request<PlanResponse>(`/plans/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
}

/** Today in New York, where plan payments run, as a calendar day. */
export function planToday(now = new Date()): Date {
  try {
    return parseDay(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now));
  } catch {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
}
