import type {
  ConfirmDepositRequest,
  ConfirmDepositResponse,
  DepositFailReason,
  PrepareDepositRequest,
  PrepareDepositResponse,
} from '../../shared/api';
import { ApiRequestError, type useApi } from '@/api/client';

type Request = ReturnType<typeof useApi>;

/** Why a Seeker deposit didn't happen, in the terms the result screen has copy for. */
export type AddFailReason = DepositFailReason | 'busy' | 'pending';

/** Asks the server for the unsigned USDC transfer. Rejects with an `AddFailError` when it would fail. */
export class AddFailError extends Error {
  constructor(readonly reason: AddFailReason) {
    super(`Add money failed: ${reason}`);
  }
}

export async function prepareDeposit(request: Request, input: PrepareDepositRequest): Promise<PrepareDepositResponse> {
  try {
    return await request<PrepareDepositResponse>('/deposits/prepare', { method: 'POST', body: JSON.stringify(input) });
  } catch (e) {
    if (e instanceof ApiRequestError) {
      const reason = (e.body as { reason?: DepositFailReason } | null)?.reason;
      if (reason) throw new AddFailError(reason);
      if (e.status >= 500) throw new AddFailError('busy');
      throw new AddFailError('unknown');
    }
    throw new AddFailError('busy'); // no connection to our server
  }
}

export const confirmDeposit = (request: Request, input: ConfirmDepositRequest) =>
  request<ConfirmDepositResponse>('/deposits/confirm', { method: 'POST', body: JSON.stringify(input) });
