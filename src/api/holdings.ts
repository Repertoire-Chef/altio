import { useQuery } from '@tanstack/react-query';

import type { FundHistoryResponse, HoldingResponse } from '../../shared/api';
import { useApi } from '@/api/client';
import { parseDay } from '@/api/plans';

/** What the user holds in one fund: SIP payments and Invest once together, one total. */
export type Holding = {
  fundId: string;
  value: number;
  putIn: number;
  /** Newest first. */
  buys: { id: string; date: Date; amount: number; kind: 'sip' | 'once' }[];
};

function toHolding(h: HoldingResponse): Holding {
  return {
    fundId: h.strategyId,
    value: Number(h.valueUsd),
    putIn: Number(h.putInUsd),
    buys: h.buys.map((b) => ({ id: b.id, date: parseDay(b.on), amount: Number(b.amountUsd), kind: b.kind })),
  };
}

export function useHoldings() {
  const request = useApi();
  return useQuery({ queryKey: ['holdings'], queryFn: () => request<HoldingResponse[]>('/holdings'), select: (d) => d.map(toHolding) });
}

export function useHolding(fundId: string): Holding | undefined {
  return useHoldings().data?.find((h) => h.fundId === fundId);
}

/** One fund's activity list and value over time (GET /holdings/:id/history). */
export function useFundHistory(fundId: string, enabled: boolean) {
  const request = useApi();
  return useQuery({
    queryKey: ['history', fundId],
    queryFn: () => request<FundHistoryResponse>(`/holdings/${encodeURIComponent(fundId)}/history`),
    enabled,
  });
}
