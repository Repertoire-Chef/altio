/**
 * Sample data for phase 3 (DESIGN.md §8). Replace with server data later.
 *
 * MOCK_ACCOUNT switches Home between the two designs:
 *   'active' → Home (money in, 3 SIPs), 'new' → Home-New (nothing in yet).
 * MOCK_CASH switches the Home "Tweak": 'low' ($50, Monday short) or 'enough' ($320).
 */
export const MOCK_ACCOUNT = 'active' as 'active' | 'new';
export const MOCK_CASH = 'low' as 'low' | 'enough';

/** The screens' sample dates are written for Monday 7 Dec 2026. */
export const MOCK_TODAY = new Date(2026, 11, 7, 9, 30);

export type RiskLevel = 'low' | 'mid' | 'high';

export type UpcomingPayment = { date: Date; amount: number; fund: string };

export type ActivityKind = 'sip-paid' | 'sip-started' | 'added' | 'withdrawn';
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

export const account = {
  firstName: 'Arjun',
  invested: 2436.4,
  cash: MOCK_CASH === 'low' ? 50 : 320,
  putIn: 2350,
  earned: 86.4,
  sipCount: 3,
  depositAddress: 'MASi45ub7Qe4ZE36UT5G6cU4ud8Fhhe4deS4F3cw9KTA',
  loopAlert: { fund: 'ONyc Loop', roomLeft: 12 } as { fund: string; roomLeft: number } | null,
};

export const isNewAccount = MOCK_ACCOUNT === 'new';

export const upcoming: UpcomingPayment[] = [
  { date: new Date(2026, 11, 11), amount: 25, fund: 'ONyc Loop' },
  { date: new Date(2026, 11, 14), amount: 50, fund: 'RWA Vault' },
];

export const featured = {
  label: 'TRENDING IN TOKENIZED ETFS',
  name: 'Gold ETF',
  sub: '1-year return x.x% · SIP from $10',
  risk: 'mid' as RiskLevel,
};

export const fundGroups = [
  { key: 'etfs', name: 'Tokenized ETFs', count: '5 funds', risk: 'mid' as RiskLevel, sky: 'aura' as const, focusY: '40%' as const },
  { key: 'income', name: 'Real-world income', count: '4 vaults', risk: 'mid' as RiskLevel, sky: 'day' as const, focusY: '60%' as const },
  { key: 'loops', name: 'RWA loops', count: '4 strategies', risk: 'high' as RiskLevel, sky: 'night' as const, focusY: '80%' as const },
];

export const activity: ActivityItem[] = [
  { id: 'a1', kind: 'sip-paid', title: 'SIP paid · RWA Vault', date: new Date(2026, 11, 7, 9, 0), amount: -50 },
  { id: 'a2', kind: 'sip-paid', title: 'SIP paid · ONyc Loop', date: new Date(2026, 11, 4), amount: -25 },
  { id: 'a3', kind: 'added', title: 'Money added', date: new Date(2026, 11, 3), detail: 'USDC on Solana', amount: 100 },
  { id: 'a4', kind: 'sip-paid', title: 'SIP paid · RWA Vault', date: new Date(2026, 10, 30), amount: -50 },
  { id: 'a5', kind: 'sip-started', title: 'SIP started · ONyc Loop', date: new Date(2026, 10, 27), detail: '$25 every Friday' },
  { id: 'a6', kind: 'withdrawn', title: 'Withdrawn', date: new Date(2026, 10, 25), detail: 'to 7Hc9…k2Qp', amount: -40 },
  { id: 'a7', kind: 'sip-paid', title: 'SIP paid · S&P 500 ETF', date: new Date(2026, 10, 20), amount: -200 },
  { id: 'a8', kind: 'added', title: 'Money added', date: new Date(2026, 10, 19), detail: 'USDC on Solana', amount: 500 },
];
