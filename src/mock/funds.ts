/**
 * Fund catalogue and the user's SIPs (sample data, DESIGN.md §8).
 * Fund figures written as x.x% / $x.xx are the design's placeholders.
 */
import { useSyncExternalStore } from 'react';

import type { SkyName } from '@/constants/skies';
import type { RiskLevel } from '@/mock/account';

export type GroupKey = 'etfs' | 'income' | 'loops';
export type FundKind = 'etf' | 'vault' | 'loop';

export type Step = { title: string; body: string };

export type FundGroup = {
  key: GroupKey;
  kind: FundKind;
  name: string;
  /** Explore card text */
  blurb: string;
  /** Group page header text */
  intro: string;
  risk: RiskLevel;
  /** Risk words on the group page header / slim row. */
  riskLabel: string;
  riskLabelShort: string;
  sky: SkyName;
  focusY: `${number}%`;
  /** Home-New uses a different crop of the same sky. */
  homeFocusY: `${number}%`;
  noun: [string, string];
  filters: { label: string; match?: (f: Fund) => boolean }[];
  steps: Step[];
};

export type Fund = {
  id: string;
  group: GroupKey;
  name: string;
  /** List sub line, e.g. "SPYx · 500 large US companies". */
  source: string;
  /** Fund page sub line under the name. */
  byline: string;
  backedBy: string;
  risk: RiskLevel;
  mono: string;
  /** Rate used by "Estimate earnings" (% a year). */
  rate: number;
  /** Provider, used by the Kamino / Loopscale filters. */
  provider?: 'Kamino' | 'Loopscale';
};

const KIND_LABEL: Record<FundKind, string> = { etf: 'Tokenized ETF', vault: 'RWA vault', loop: 'RWA loop' };
const RISK_WORD: Record<RiskLevel, string> = { low: 'Lower', mid: 'Medium', high: 'Higher' };
export const riskWord = (r: RiskLevel) => RISK_WORD[r];
export const riskLabel = (r: RiskLevel) => `${RISK_WORD[r]} risk`;

const byProvider = (p: Fund['provider']) => (f: Fund) => f.provider === p;
const byBacking = (b: string) => (f: Fund) => f.backedBy === b;

export const groups: Record<GroupKey, FundGroup> = {
  etfs: {
    key: 'etfs',
    kind: 'etf',
    name: 'Tokenized ETFs',
    blurb: 'S&P 500, Nasdaq-100, total US market, gold and T-bills. Each token is backed by a real share.',
    intro: 'Real ETFs, as tokens. Each token is backed 1:1 by a real ETF share held with a regulated custodian.',
    risk: 'mid',
    riskLabel: 'Lower to medium risk',
    riskLabelShort: 'Lower–medium',
    sky: 'aura',
    focusY: '40%',
    homeFocusY: '40%',
    noun: ['fund', 'funds'],
    filters: [
      { label: 'All' },
      { label: 'US stocks', match: byBacking('US stocks') },
      { label: 'Gold', match: byBacking('Gold') },
      { label: 'Treasuries', match: byBacking('Treasury bills') },
    ],
    steps: [
      { title: 'Your SIP buys a slice', body: 'Every payment buys a fraction of the ETF token, however small.' },
      { title: 'Backed by the real share', body: 'The issuer holds one real ETF share for every token.' },
      { title: 'Value follows the ETF', body: 'When the ETF’s price moves, your holding moves with it.' },
    ],
  },
  income: {
    key: 'income',
    kind: 'vault',
    name: 'Real-world income',
    blurb: 'Lend dollars against reinsurance, commodity loans and private credit.',
    intro: 'Your dollars are lent to borrowers who put up real-world assets as collateral. Their interest is your return.',
    risk: 'mid',
    riskLabel: 'Lower to medium risk',
    riskLabelShort: 'Lower–medium',
    sky: 'day',
    focusY: '30%',
    homeFocusY: '60%',
    noun: ['vault', 'vaults'],
    filters: [{ label: 'All' }, { label: 'Kamino', match: byProvider('Kamino') }, { label: 'Loopscale', match: byProvider('Loopscale') }],
    steps: [
      { title: 'You add dollars', body: 'Each SIP payment goes into the vault.' },
      { title: 'A curator lends it out', body: 'Only to borrowers who lock up RWA tokens as collateral.' },
      { title: 'Interest builds up', body: 'If a borrower defaults and the collateral falls short, you can lose money.' },
    ],
  },
  loops: {
    key: 'loops',
    kind: 'loop',
    name: 'RWA loops',
    blurb: 'Borrow dollars against RWA tokens to boost yield. For experienced investors.',
    intro:
      'Your dollars buy an RWA token, then more dollars are borrowed against it to buy more. Yield and losses both grow.',
    risk: 'high',
    riskLabel: 'Higher risk',
    riskLabelShort: 'Higher risk',
    sky: 'night',
    focusY: '80%',
    homeFocusY: '80%',
    noun: ['strategy', 'strategies'],
    filters: [{ label: 'All' }, { label: 'Kamino', match: byProvider('Kamino') }, { label: 'Loopscale', match: byProvider('Loopscale') }],
    steps: [
      { title: 'Your SIP buys the RWA token', body: 'For example ONyc, which earns reinsurance yield.' },
      { title: 'Dollars are borrowed against it', body: 'Then used to buy more of the same token, a few times over.' },
      { title: 'You earn the gap', body: 'Token yield minus borrowing cost, multiplied by the leverage.' },
    ],
  },
};

export const groupOrder: GroupKey[] = ['etfs', 'income', 'loops'];

const etf = (id: string, name: string, source: string, backedBy: string, risk: RiskLevel, byline = source): Fund => ({
  id,
  group: 'etfs',
  name,
  source,
  byline,
  backedBy,
  risk,
  mono: 'ETF',
  rate: 7,
});

export const funds: Fund[] = [
  etf('t-bills-etf', 'T-Bills ETF', 'TBLLx · US Treasury bills', 'Treasury bills', 'low'),
  etf('sp500-etf', 'S&P 500 ETF', 'SPYx · 500 large US companies', 'US stocks', 'mid', 'SPYx · tracks 500 large US companies'),
  etf('nasdaq100-etf', 'Nasdaq-100 ETF', 'QQQx · 100 large US companies', 'US stocks', 'mid'),
  etf('total-us-etf', 'Total US Market ETF', 'VTIx · the whole US market', 'US stocks', 'mid'),
  etf('gold-etf', 'Gold ETF', 'GLDx · tracks gold', 'Gold', 'mid'),
  { id: 'rwa-vault', group: 'income', name: 'RWA Vault', source: 'Kamino · curated by RockawayX', byline: 'Kamino · curated by RockawayX', backedBy: 'Mixed RWA credit', risk: 'low', mono: 'K', rate: 6, provider: 'Kamino' },
  { id: 'commodity-yield', group: 'income', name: 'Commodity Yield', source: 'Kamino Institutional', byline: 'Kamino Institutional', backedBy: 'Commodity loans', risk: 'mid', mono: 'K', rate: 6, provider: 'Kamino' },
  { id: 'onre-vault', group: 'income', name: 'OnRe Reinsurance Vault', source: 'Loopscale', byline: 'Loopscale', backedBy: 'Reinsurance', risk: 'mid', mono: 'L', rate: 6, provider: 'Loopscale' },
  { id: 'apollo-vault', group: 'income', name: 'Apollo Credit Vault', source: 'Loopscale', byline: 'Loopscale', backedBy: 'Apollo credit fund', risk: 'mid', mono: 'L', rate: 6, provider: 'Loopscale' },
  { id: 'onyc-loop', group: 'loops', name: 'ONyc Loop', source: 'Loopscale · leveraged', byline: 'Loopscale · leveraged', backedBy: 'Reinsurance', risk: 'high', mono: 'L', rate: 10, provider: 'Loopscale' },
  { id: 'prime-loop', group: 'loops', name: 'PRIME Loop', source: 'Loopscale · leveraged', byline: 'Loopscale · leveraged', backedBy: 'RWA yield token', risk: 'high', mono: 'L', rate: 10, provider: 'Loopscale' },
  { id: 'acred-loop', group: 'loops', name: 'ACRED Loop', source: 'Loopscale · leveraged', byline: 'Loopscale · leveraged', backedBy: 'Apollo credit fund', risk: 'high', mono: 'L', rate: 10, provider: 'Loopscale' },
  { id: 'onyc-multiply', group: 'loops', name: 'ONyc Multiply', source: 'Kamino · leveraged', byline: 'Kamino · leveraged', backedBy: 'Reinsurance', risk: 'high', mono: 'K', rate: 10, provider: 'Kamino' },
];

export const fundById = (id: string) => funds.find((f) => f.id === id);
export const fundsIn = (g: GroupKey) => funds.filter((f) => f.group === g);
export const kindOf = (f: Fund) => groups[f.group].kind;
export const kindLabel = (f: Fund) => KIND_LABEL[kindOf(f)];
export const countLabel = (g: FundGroup, n: number) => `${n} ${g.noun[n === 1 ? 0 : 1]}`;

/** The three facts under a fund's header (Fund-*.dc.html). */
export function fundStats(f: Fund): { k: string; v: string }[] {
  switch (kindOf(f)) {
    case 'etf':
      return [
        { k: 'Price', v: '$x.xx' },
        { k: '1Y return', v: 'x.x%' },
        { k: 'Backed by', v: 'Real shares, 1:1' },
      ];
    case 'vault':
      return [
        { k: 'Current APY', v: 'x.x%' },
        { k: 'Backed by', v: f.backedBy },
        { k: 'SIP from', v: '$[min]' },
      ];
    case 'loop':
      return [
        { k: 'Current APY', v: 'x.x%' },
        { k: 'Leverage', v: 'x.x×' },
        { k: 'Backed by', v: f.backedBy },
      ];
  }
}

/** Metric shown on the group list row. */
export const listMetric = (f: Fund) => (kindOf(f) === 'etf' ? '1Y x.x%' : 'x.x% APY');

/** Small print under "Estimate earnings". */
export function estimateNote(f: Fund, rate: string) {
  switch (kindOf(f)) {
    case 'etf':
      return `Assumes ${rate} a year, based on past returns. ETF prices go up and down, so this is not guaranteed.`;
    case 'vault':
      return `Assumes today’s ${rate} APY stays the same. The rate changes with demand, so this is not guaranteed.`;
    case 'loop':
      return `Assumes today’s ${rate} APY stays the same. Borrowing costs and the token price can change, and you can lose money.`;
  }
}

/**
 * Footnote at the bottom of a fund page. The design only has the S&P 500 ETF
 * wording for ETFs; Gold and T-bills get the same sentence without "US stock market".
 */
export function fundFootnote(f: Fund) {
  switch (kindOf(f)) {
    case 'etf':
      return f.backedBy === 'US stocks'
        ? 'The value moves with the US stock market and can go down. Not a bank deposit.'
        : 'The value can go down. Not a bank deposit.';
    case 'vault':
      return 'Not a bank deposit and not insured. If borrowers default and their collateral falls short, you can lose money. Withdrawals can wait if most of the pool is lent out.';
    case 'loop':
      return 'Leverage makes losses bigger as well as gains.';
  }
}

// ---- The user's SIPs --------------------------------------------------------

export type Schedule = { every: 'week'; weekday: number } | { every: 'month'; day: number };

export type Sip = {
  fundId: string;
  amount: number;
  schedule: Schedule;
  value: number;
  putIn: number;
  /** First payment. */
  since: Date;
  /** Payment dates the user skipped. */
  skipped: Date[];
  next: Date;
  /** Loops only: room before auto-close, %. */
  roomLeft?: number;
};

let sips: Sip[] = [
  {
    fundId: 'rwa-vault',
    amount: 50,
    schedule: { every: 'week', weekday: 1 },
    value: 1184.2,
    putIn: 1150,
    since: new Date(2026, 8, 21),
    skipped: [new Date(2026, 10, 23)],
    next: new Date(2026, 11, 14),
  },
  {
    fundId: 'sp500-etf',
    amount: 200,
    schedule: { every: 'month', day: 20 },
    value: 836.4,
    putIn: 800,
    since: new Date(2026, 7, 20),
    skipped: [],
    next: new Date(2026, 11, 20),
  },
  {
    fundId: 'onyc-loop',
    amount: 25,
    schedule: { every: 'week', weekday: 5 },
    value: 415.8,
    putIn: 400,
    since: new Date(2026, 10, 27),
    skipped: [],
    next: new Date(2026, 11, 11),
    roomLeft: 12,
  },
];

// A tiny in-memory store so a SIP started in the app shows up straight away.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSips = () => sips;

export function addSip(sip: Sip) {
  sips = [...sips.filter((s) => s.fundId !== sip.fundId), sip];
  listeners.forEach((l) => l());
}

export function useSips() {
  return useSyncExternalStore(subscribe, getSips);
}

export function useSip(fundId: string) {
  return useSips().find((s) => s.fundId === fundId);
}
