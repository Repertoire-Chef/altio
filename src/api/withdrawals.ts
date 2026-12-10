import type { CreateWithdrawalRequest, WithdrawalResponse } from '../../shared/api';
import { ApiRequestError, type useApi } from '@/api/client';

/** A new key per confirmed slide; retries of that one request reuse it, so money is never sent twice. */
export const newIdempotencyKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/**
 * Sends a withdrawal. A dropped connection is retried with the same key (the server returns the first
 * attempt instead of sending again); a refusal from the server is not retried.
 */
export async function sendWithdrawal(
  request: ReturnType<typeof useApi>,
  input: Omit<CreateWithdrawalRequest, 'source'>,
): Promise<WithdrawalResponse> {
  const body = JSON.stringify({ ...input, source: 'embedded' } satisfies CreateWithdrawalRequest);
  for (let attempt = 0; ; attempt++) {
    try {
      return await request<WithdrawalResponse>('/withdrawals', { method: 'POST', body });
    } catch (e) {
      if (e instanceof ApiRequestError || attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}
