import { SeekerConnect, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Solana Seeker sign-in (DESIGN.md §6.12). Android only. "Seeker phones" = a Solana Mobile certified wallet is
 * installed; in development any Mobile Wallet Adapter wallet (e.g. the Mock MWA Wallet on an emulator) counts too.
 */

/** The wallet shows this host in its consent sheet, so it must be a real https URL. */
const IDENTITY_URI = process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')
  ? process.env.EXPO_PUBLIC_API_URL
  : 'https://altio-production.up.railway.app';

export const SEEKER_IDENTITY = { name: 'Altio', uri: IDENTITY_URI, icon: 'favicon.ico' };

let configured: Promise<void> | null = null;
/** `configure` must run once before anything else. */
export function configureSeeker() {
  configured ??= SeekerConnect.configure({ identity: SEEKER_IDENTITY }).catch((e) => {
    configured = null;
    throw e;
  });
  return configured;
}

/**
 * Test builds (the APK attached to GitHub releases) set EXPO_PUBLIC_SEEKER_ANY_WALLET=1 so that, as in development,
 * any Mobile Wallet Adapter wallet counts, e.g. a Fake Wallet on an emulator.
 */
const ANY_WALLET = __DEV__ || process.env.EXPO_PUBLIC_SEEKER_ANY_WALLET === '1';

/** Whether to offer "Continue with Seeker" on this phone. */
export function useSeekerAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let live = true;
    configureSeeker()
      .then(() => SeekerConnect.walletAvailability())
      .then((w) => live && setAvailable(w === 'certified' || (ANY_WALLET && w === 'other')))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return available;
}

/** What went wrong, in the terms the sign-in screen cares about. */
export type SeekerFailure = 'no-wallet' | 'cancelled' | 'failed';

export class SeekerSignInError extends Error {
  constructor(readonly kind: SeekerFailure, cause?: unknown) {
    super(`Seeker sign-in: ${kind}`, { cause });
  }
}

export function classifySeekerError(e: unknown): SeekerFailure {
  if (e instanceof SeekerSignInError) return e.kind;
  if (e instanceof SeekerConnectError) {
    if (e.code === 'no-wallet-found') return 'no-wallet';
    if (e.code === 'cancelled' || e.code === 'authorization-declined' || e.code === 'request-declined') return 'cancelled';
  }
  return 'failed';
}

/** Mobile Wallet Adapter returns the signature; some wallets return message + signature. Keep the last 64 bytes. */
export function toBase64Signature(signed: Uint8Array) {
  const sig = signed.length > 64 ? signed.slice(signed.length - 64) : signed;
  let s = '';
  for (const b of sig) s += String.fromCharCode(b);
  return btoa(s);
}

export const forgetSeeker = () => SeekerConnect.disconnect().catch(() => {});

/** Where "Add money" goes: the chooser on Seeker phones, the address screen elsewhere (DESIGN.md §6.12). */
export function useAddMoneyHref() {
  return useSeekerAvailable() ? ('/add' as const) : ('/add-money' as const);
}
