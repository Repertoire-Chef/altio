import type { CreateInvestmentRequest, InvestmentResponse, Strategy } from '../../shared/api';
import { ApiRequestError, type useApi } from '@/api/client';

/** Buying once works for tokens and Gold so far; vaults and pools come later. */
export const canInvestOnce = (s: Strategy) => s.kind === 'token';

/**
 * Buys a strategy once. A dropped connection is retried with the same key (the server returns the first
 * attempt instead of buying again); a refusal from the server is not retried.
 */
export async function sendInvestment(
  request: ReturnType<typeof useApi>,
  input: CreateInvestmentRequest,
): Promise<InvestmentResponse> {
  const body = JSON.stringify(input);
  for (let attempt = 0; ; attempt++) {
    try {
      return await request<InvestmentResponse>('/investments', { method: 'POST', body });
    } catch (e) {
      if (e instanceof ApiRequestError || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}
