/**
 * Mock withdrawal until the backend exists (phase 7).
 * Flip MOCK_WITHDRAW_RESULT to 'fail' to see the failure result.
 */
export const MOCK_WITHDRAW_RESULT = 'ok' as 'ok' | 'fail';
/** The design's prototype waits 7s; the app waits for the backend. */
export const MOCK_WITHDRAW_DELAY_MS = 7000;
/** Sample transaction signature from the design. */
export const SAMPLE_SIGNATURE =
  'VxcwrWVZweDCtZXhgsC7VLA6btymh3fSVipgiBg1va543DyGf2rWMVevDaFhKY1j6WiJTcv6nHMqFZK25dr7S7wK';

export function withdraw(_amount: number, _to: string): Promise<'ok' | 'fail'> {
  return new Promise((resolve) => setTimeout(() => resolve(MOCK_WITHDRAW_RESULT), MOCK_WITHDRAW_DELAY_MS));
}
