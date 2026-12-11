/**
 * The user's SIPs (sample data, DESIGN.md §8) until plans are real. The strategies themselves come from the
 * server (src/features/funds/strategies.ts).
 */
import { useSyncExternalStore } from 'react';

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
    fundId: 'rockawayx-vault',
    amount: 50,
    schedule: { every: 'week', weekday: 1 },
    value: 1184.2,
    putIn: 1150,
    since: new Date(2026, 8, 21),
    skipped: [new Date(2026, 10, 23)],
    next: new Date(2026, 11, 14),
  },
  {
    fundId: 'sp500',
    amount: 200,
    schedule: { every: 'month', day: 20 },
    value: 836.4,
    putIn: 800,
    since: new Date(2026, 7, 20),
    skipped: [],
    next: new Date(2026, 11, 20),
  },
  {
    fundId: 'prime-loop',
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
