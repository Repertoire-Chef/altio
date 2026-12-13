import { useQuery } from '@tanstack/react-query';

import type { ActivityEntry } from '../../shared/api';
import { useApi } from '@/api/client';
import { useStrategies } from '@/features/funds/strategies';
import { shortAddress } from '@/lib/address';
import { scheduleText } from '@/lib/sip';

export type ActivityKind = ActivityEntry['kind'];
export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  title: string;
  date: Date;
  /** Shown after the date, e.g. "USDC on Solana". */
  detail?: string;
  /** Signed: money in is positive. Omitted for events without money. */
  amount?: number;
};

/** A payment that's coming up, for Home's "Coming up" and the cash coverage note. */
export type UpcomingPayment = { date: Date; amount: number; fund: string };

/**
 * The user's history from the server (GET /activity), with the screens' titles. "Invested once · …" is placeholder
 * copy (the design only has SIP payments).
 */
export function useActivity() {
  const request = useApi();
  const { data: strategies } = useStrategies();
  const query = useQuery({ queryKey: ['activity'], queryFn: () => request<ActivityEntry[]>('/activity') });
  const name = (id?: string) => strategies?.find((s) => s.id === id)?.name ?? 'a fund';
  const items: ActivityItem[] | undefined = query.data?.map((e) => {
    const amount = Number(e.amountUsd);
    const date = new Date(e.at);
    switch (e.kind) {
      case 'added':
        return { id: e.id, kind: e.kind, title: 'Money added', date, detail: 'USDC on Solana', amount };
      case 'withdrawn':
        return { id: e.id, kind: e.kind, title: 'Withdrawn', date, detail: e.toAddress ? `to ${shortAddress(e.toAddress)}` : undefined, amount: -amount };
      case 'sip-paid':
        return { id: e.id, kind: e.kind, title: `SIP paid · ${name(e.strategyId)}`, date, amount: -amount };
      case 'invested':
        return { id: e.id, kind: e.kind, title: `Invested once · ${name(e.strategyId)}`, date, amount: -amount };
      case 'sold':
        return { id: e.id, kind: e.kind, title: `Sold · ${name(e.strategyId)}`, date, amount };
      case 'sip-started': {
        const s = e.schedule;
        const detail = s ? scheduleText(amount, s.every === 'week' ? { every: 'week', weekday: s.day } : { every: 'month', day: s.day }) : undefined;
        return { id: e.id, kind: e.kind, title: `SIP started · ${name(e.strategyId)}`, date, detail };
      }
    }
  });
  return { ...query, items };
}
