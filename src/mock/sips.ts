/**
 * The user's SIPs until plans are real (step 3: plans on the server). The user has none, so every strategy
 * page shows its before-investing view. A SIP started in the app is kept here, in memory, until the app
 * restarts. The strategies themselves come from the server (src/features/funds/strategies.ts).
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

let sips: Sip[] = [];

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
