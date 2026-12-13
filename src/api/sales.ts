import { useQuery } from '@tanstack/react-query';

import type { CreateSaleRequest, SaleQuoteResponse, SaleResponse } from '../../shared/api';
import { ApiRequestError, useApi } from '@/api/client';

/** Params the Sell screens pass along: the fund, and dollars or everything. */
export type SellParams = { fund: string; amount?: string; all?: string; key?: string };

/** The review screen's estimate (Titan quote, refreshed every 20 s while the screen is open). */
export function useSaleQuote(fund: string, amount: string | undefined, all: boolean) {
  const request = useApi();
  return useQuery({
    queryKey: ['saleQuote', fund, all ? 'all' : amount],
    queryFn: () =>
      request<SaleQuoteResponse>('/sales/quote', { method: 'POST', body: JSON.stringify({ strategyId: fund, amount: all ? undefined : amount, all }) }),
    refetchInterval: 20_000,
    retry: 1,
  });
}

/**
 * Sells. A dropped connection is retried with the same key (the server returns the first attempt, never selling
 * twice); a refusal from the server is not retried.
 */
export async function sendSale(request: ReturnType<typeof useApi>, input: CreateSaleRequest): Promise<SaleResponse> {
  const body = JSON.stringify(input);
  for (let attempt = 0; ; attempt++) {
    try {
      return await request<SaleResponse>('/sales', { method: 'POST', body });
    } catch (e) {
      if (e instanceof ApiRequestError || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

/** DESIGN.md §6.8: one line per kind of failure. */
export const SALE_FAILURE: Record<NonNullable<SaleResponse['reason']>, string> = {
  price: 'Price moved too fast. Try again.',
  liquidity: 'Not enough buyers now. Try a smaller amount.',
  network: 'Network busy. Try again in a minute.',
  other: 'Something went wrong. Try again.',
};

/** Shares for stocks and ETFs, ounces for gold. */
export const unitWord = (fundId: string) => (fundId === 'gold' ? 'oz' : 'shares');
