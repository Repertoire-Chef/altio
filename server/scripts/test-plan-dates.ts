/**
 * Checks the plan date logic (payment days, New York midnight across daylight saving).
 *   npx tsx --env-file=.env scripts/test-plan-dates.ts
 */
import { _internals, addDays, dueOnOrAfter } from '../src/plans';

let failed = 0;
const t = (got: string, want: string) => {
  if (got !== want) failed++;
  console.log(got === want ? 'ok  ' : 'FAIL', got, got === want ? '' : `expected ${want}`);
};

// 2026-12-13 is a Sunday.
t(dueOnOrAfter({ every: 'week', day: 1 }, '2026-12-13'), '2026-12-14');
t(dueOnOrAfter({ every: 'week', day: 1 }, '2026-12-14'), '2026-12-14');
t(dueOnOrAfter({ every: 'week', day: 5 }, '2026-12-14'), '2026-12-18');
t(dueOnOrAfter({ every: 'month', day: 13 }, '2026-12-13'), '2026-12-13');
t(dueOnOrAfter({ every: 'month', day: 12 }, '2026-12-13'), '2027-01-12');
t(dueOnOrAfter({ every: 'month', day: 28 }, '2027-01-29'), '2027-02-28');
t(dueOnOrAfter({ every: 'month', day: 5 }, '2026-12-29'), '2027-01-05');
t(addDays('2026-12-31', 1), '2027-01-01');
// New York midnight: EST is UTC−5, EDT (from 14 Mar 2027) UTC−4.
t(_internals.nyMidnight('2026-12-14').toISOString(), '2026-12-14T05:00:00.000Z');
t(_internals.nyMidnight('2027-03-14').toISOString(), '2027-03-14T05:00:00.000Z');
t(_internals.nyMidnight('2027-03-15').toISOString(), '2027-03-15T04:00:00.000Z');
t(_internals.nyParts(new Date('2026-12-14T15:00:00Z')).minutes.toString(), String(10 * 60));

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
