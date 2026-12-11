/**
 * Auto invest: the 5 groups (copy and visuals from design/screens/Funds + Group-*.dc.html) and the
 * strategies in them (from the server, GET /strategies, with live figures from CoinGecko and Kamino).
 */
import { useQuery } from '@tanstack/react-query';

import type { RiskLevel, StrategiesResponse, Strategy, StrategyGroup } from '../../../shared/api';
import { useApi } from '@/api/client';
import { riskLabel } from '@/components/RiskTag';
import type { SkyName } from '@/constants/skies';
import { pct, usd, usdSize } from '@/lib/format';
import { MIN_SIP } from '@/lib/sip';

export type { Strategy, StrategyGroup };
export type Step = { title: string; body: string };

export type Group = {
  key: StrategyGroup;
  name: string;
  /** Strategy page tag: "Core fund · Lower risk". */
  singular: string;
  /** Explore card text. */
  blurb: string;
  /** Group page header text. */
  intro: string;
  risk: RiskLevel;
  /** Words on the slim header pill. */
  riskShort: string;
  sky: SkyName;
  focusY: `${number}%`;
  /** Home-New uses a different crop of the same sky. */
  homeFocusY: `${number}%`;
  noun: [string, string];
  /** Explore card's right-hand label: "3 funds →" or "Up to 7.45% APY →". */
  exploreLabel: 'count' | 'bestApy';
  filters: { label: string; match?: (s: Strategy) => boolean }[];
  steps: Step[];
};

const SAVINGS_STEPS: Step[] = [
  { title: 'You add dollars', body: 'Each SIP payment goes into the vault.' },
  { title: 'A curator lends it out', body: 'Only to borrowers who lock up RWA tokens as collateral.' },
  { title: 'Interest builds up', body: 'If a borrower defaults and the collateral falls short, you can lose money.' },
];

const TOKEN_STEPS: Step[] = [
  { title: 'Your SIP buys a slice', body: 'Every payment buys a fraction of the ETF token, however small.' },
  { title: 'Backed by the real share', body: 'The issuer holds one real ETF share for every token.' },
  { title: 'Value follows the ETF', body: 'When the ETF’s price moves, your holding moves with it.' },
];

export const groups: Record<StrategyGroup, Group> = {
  core: {
    key: 'core',
    name: 'Core funds',
    singular: 'Core fund',
    blurb: 'S&P 500, Nasdaq-100 and gold, as tokens.',
    intro: 'The big index funds and gold, as tokens. Each token follows a real fund.',
    risk: 'low',
    riskShort: 'Lower',
    sky: 'aura',
    focusY: '40%',
    homeFocusY: '40%',
    noun: ['fund', 'funds'],
    exploreLabel: 'count',
    filters: [
      { label: 'All' },
      { label: 'US stocks', match: (s) => s.source.includes('companies') },
      { label: 'Gold', match: (s) => s.source.includes('Gold') },
    ],
    steps: TOKEN_STEPS,
  },
  stocks: {
    key: 'stocks',
    name: 'Top companies',
    singular: 'Top company',
    blurb: 'NVIDIA, Apple, Microsoft and more, one share at a time.',
    intro: 'Single US companies, as tokens. Bigger swings than a fund, because it’s one company.',
    risk: 'midhigh',
    riskShort: 'Med–high',
    sky: 'field',
    focusY: '45%',
    homeFocusY: '45%',
    noun: ['stock', 'stocks'],
    exploreLabel: 'count',
    filters: [
      { label: 'All' },
      { label: 'Tech', match: (s) => s.risk !== 'mid' },
      { label: 'Steadier', match: (s) => s.risk === 'mid' },
    ],
    steps: [
      { title: 'Your SIP buys a slice', body: 'Every payment buys a fraction of the stock token, however small.' },
      { title: 'Backed by the real share', body: 'The issuer holds one real share for every token.' },
      { title: 'Value follows the stock', body: 'When the share price moves, your holding moves with it.' },
    ],
  },
  income: {
    key: 'income',
    name: 'Managed income',
    singular: 'Managed income',
    blurb: 'A professional lends your dollars to real-world borrowers.',
    intro: 'A curator spreads your dollars across real-world lending. Borrowers’ interest is your return.',
    risk: 'mid',
    riskShort: 'Medium',
    sky: 'day',
    focusY: '30%',
    homeFocusY: '60%',
    noun: ['vault', 'vaults'],
    exploreLabel: 'bestApy',
    filters: [{ label: 'All' }],
    steps: SAVINGS_STEPS,
  },
  lending: {
    key: 'lending',
    name: 'Direct lending',
    singular: 'Direct lending',
    blurb: 'Lend straight into one market. Exits depend on what’s free.',
    intro: 'Your dollars go straight into one lending market. You can only take out what borrowers aren’t using.',
    risk: 'midhigh',
    riskShort: 'Med–high',
    sky: 'dusk',
    focusY: '40%',
    homeFocusY: '40%',
    noun: ['pool', 'pools'],
    exploreLabel: 'bestApy',
    filters: [{ label: 'All' }],
    steps: [
      SAVINGS_STEPS[0],
      { title: 'It’s lent in one market', body: 'Borrowers lock up collateral to borrow it. While it’s lent, it can’t be withdrawn.' },
      SAVINGS_STEPS[2],
    ],
  },
  leveraged: {
    key: 'leveraged',
    name: 'Leveraged',
    singular: 'Leveraged',
    blurb: 'Borrowed money makes gains and losses bigger.',
    intro: 'Leverage makes gains and losses bigger. Only for money you won’t need soon.',
    risk: 'high',
    riskShort: 'High risk',
    sky: 'night',
    focusY: '80%',
    homeFocusY: '80%',
    noun: ['strategy', 'strategies'],
    exploreLabel: 'count',
    filters: [{ label: 'All' }],
    steps: [
      { title: 'Your SIP buys the RWA token', body: 'For the PRIME loop. The 3× Nasdaq fund uses leverage inside the fund instead.' },
      { title: 'Dollars are borrowed against it', body: 'Then used to buy more of the same token, a few times over.' },
      { title: 'You earn the gap', body: 'Token yield minus borrowing cost, multiplied by the leverage.' },
    ],
  },
};

/** Explore order (Funds.dc.html). */
export const groupOrder: StrategyGroup[] = ['core', 'stocks', 'income', 'lending', 'leveraged'];
/** Home-New's "Where to start" cards. */
export const homeGroups: StrategyGroup[] = ['core', 'income', 'leveraged'];
/** Home's "Worth a look" card (Home.dc.html). */
export const FEATURED = { id: 'gold', label: 'TRENDING IN CORE FUNDS' } as const;

// ---- Data --------------------------------------------------------------------

/** Every strategy with its latest figures. The server refreshes them every 5 minutes. */
export function useStrategies() {
  const request = useApi();
  return useQuery({
    queryKey: ['strategies'],
    queryFn: () => request<StrategiesResponse>('/strategies'),
    staleTime: 60_000,
    select: (d) => d.strategies,
  });
}

/** One strategy, or undefined while loading or if the id is unknown. */
export function useStrategy(id: string | undefined) {
  return useStrategies().data?.find((s) => s.id === id);
}

export const inGroup = (list: Strategy[] | undefined, g: StrategyGroup) => (list ?? []).filter((s) => s.group === g);
export const countLabel = (g: Group, n: number) => `${n} ${g.noun[n === 1 ? 0 : 1]}`;

// ---- What the screens show -----------------------------------------------------

const DASH = '—';
const m = (s: Strategy) => s.metrics;

/** Rate used by estimates, % a year: the past year's return for tokens, today's APY for the rest. */
export function rateOf(s: Strategy): number | null {
  return (s.kind === 'token' ? m(s)?.change1yPct : m(s)?.apyPct) ?? null;
}

/** "Core fund · Lower risk" */
export const kindRisk = (s: Strategy) => `${groups[s.group].singular} · ${riskLabel(s.risk)}`;

/** List line under the name; lending pools add how much is lent out. */
export function sourceLine(s: Strategy) {
  const lent = m(s)?.lentPct;
  return s.kind === 'pool' && lent != null ? `${s.source} · ${Math.round(lent)}% lent out` : s.source;
}

/** Right-hand figure on a group row: "1Y 2.7%" or "7.45% APY". */
export function listMetric(s: Strategy) {
  if (s.kind === 'token') {
    const c = m(s)?.change1yPct;
    return `1Y ${c == null ? DASH : pct(c, 1)}`;
  }
  const a = m(s)?.apyPct;
  return a == null ? `${DASH} APY` : `${pct(a)} APY`;
}

/** Data line on a group row: pool size and daily volume, vault size and 30-day APY, or free to withdraw. */
export function dataLine(s: Strategy) {
  const x = m(s);
  switch (s.kind) {
    case 'token': {
      const pool = x?.poolUsd != null ? usdSize(x.poolUsd) : DASH;
      const vol = x?.volume24hUsd != null ? usdSize(x.volume24hUsd) : DASH;
      return `Pool ${pool} · ${s.note ?? `${vol} traded a day`}`;
    }
    case 'vault':
      return `Vault ${x?.tvlUsd != null ? usdSize(x.tvlUsd) : DASH} · 30-day avg ${x?.apy30dPct != null ? pct(x.apy30dPct) : DASH}`;
    case 'pool':
      return `${x?.freeUsd != null ? usdSize(x.freeUsd) : DASH} free to withdraw`;
    case 'loop':
      return s.note ?? '';
  }
}

/** The three facts under a strategy page's header (Fund-*.dc.html). */
export function strategyStats(s: Strategy): { k: string; v: string }[] {
  const x = m(s);
  const apy = x?.apyPct != null ? pct(x.apyPct) : DASH;
  switch (s.kind) {
    case 'token':
      return [
        { k: 'Price', v: x?.priceUsd != null ? usd(x.priceUsd) : DASH },
        { k: '1Y return', v: x?.change1yPct != null ? pct(x.change1yPct, 1) : DASH },
        { k: 'Backed by', v: s.backedBy },
      ];
    case 'vault':
    case 'pool':
      return [
        { k: 'Current APY', v: apy },
        { k: 'Backed by', v: s.backedBy },
        { k: 'SIP from', v: `$${MIN_SIP}` },
      ];
    case 'loop':
      // Leverage is not known yet (DESIGN.md §8); the loop is built later.
      return [
        { k: 'Current APY', v: apy },
        { k: 'Leverage', v: 'x.x×' },
        { k: 'Backed by', v: s.backedBy },
      ];
  }
}

/** Small print under "Estimate earnings". */
export function estimateNote(s: Strategy, rate: string) {
  switch (s.kind) {
    case 'token':
      return `Assumes ${rate} a year, based on past returns. ETF prices go up and down, so this is not guaranteed.`;
    case 'vault':
    case 'pool':
      return `Assumes today’s ${rate} APY stays the same. The rate changes with demand, so this is not guaranteed.`;
    case 'loop':
      return `Assumes today’s ${rate} APY stays the same. Borrowing costs and the token price can change, and you can lose money.`;
  }
}

/** Footnote at the bottom of a strategy page. Gold gets the ETF sentence without "US stock market". */
export function strategyFootnote(s: Strategy) {
  switch (s.kind) {
    case 'token':
      return s.id === 'gold'
        ? 'The value can go down. Not a bank deposit.'
        : 'The value moves with the US stock market and can go down. Not a bank deposit.';
    case 'vault':
    case 'pool':
      return 'Not a bank deposit and not insured. If borrowers default and their collateral falls short, you can lose money. Withdrawals can wait if most of the pool is lent out.';
    case 'loop':
      return 'Leverage makes losses bigger as well as gains.';
  }
}
