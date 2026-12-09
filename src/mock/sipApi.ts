/**
 * Mock "start a SIP" request until the backend exists (phase 7).
 * Flip MOCK_SIP_RESULT to 'fail' to see the failure result.
 */
import { firstPayment } from '@/lib/sip';
import { MOCK_TODAY } from '@/mock/account';
import { addSip, type Schedule } from '@/mock/funds';

export const MOCK_SIP_RESULT = 'ok' as 'ok' | 'fail';
/** The design's prototype waits 7s; the app waits for the backend. */
export const MOCK_SIP_DELAY_MS = 7000;

export function startSip(fundId: string, amount: number, schedule: Schedule): Promise<'ok' | 'fail'> {
  return new Promise((resolve) =>
    setTimeout(() => {
      if (MOCK_SIP_RESULT === 'ok') {
        const first = firstPayment(schedule, MOCK_TODAY);
        addSip({ fundId, amount, schedule, value: 0, putIn: 0, since: first, skipped: [], next: first });
      }
      resolve(MOCK_SIP_RESULT);
    }, MOCK_SIP_DELAY_MS),
  );
}
