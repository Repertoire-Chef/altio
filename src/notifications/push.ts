import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { API_URL } from '@/api/client';
import { queryClient } from '@/api/queries';

/**
 * Push notifications on the device (the server decides what to send: server/src/notifications.ts). DESIGN.md §6.11.
 * - Permission: our sheet on the "all set" screen after the first plan (`shouldOfferPush`, then `turnOnPush`); if the
 *   user says Not now or denies, one more ask as a banner on Manage after a missed payment (`shouldReaskPush`).
 * - Whenever permission is on and the user is signed in, this device's Expo push token is saved on the server.
 * - Tapping a notification opens its `url` and marks that alert read.
 */

type Request = <T>(path: string, init?: RequestInit) => Promise<T>;

Notifications.setNotificationHandler({
  handleNotification: async (n) => {
    // Failed one-time buys/sales show only when the app is closed: the result screen already said so.
    const show = n.request.content.data?.onlyWhenClosed !== true;
    return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
  },
});

/** The token this launch saved on the server, so it is sent once and can be removed on sign-out. */
let saved: string | null = null;

async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  // PLACEHOLDER COPY: channel names show in Android's notification settings for the app.
  await Notifications.setNotificationChannelAsync('default', { name: 'Payments', importance: AndroidImportance.HIGH });
  // "Paid" is on a silent channel (§6.11).
  await Notifications.setNotificationChannelAsync('quiet', { name: 'Payments done', importance: AndroidImportance.LOW, sound: null });
}

/** Saves this device's push token on the server if notifications are allowed. Never asks. */
export async function registerIfAllowed(request: Request) {
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  await ensureChannels();
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (token === saved) return;
  await request('/push-tokens', { method: 'POST', body: JSON.stringify({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' }) });
  saved = token;
}

// ---- Asking ----------------------------------------------------------------------

const ASKED = 'push-asked';
const REASKED = 'push-reasked';

export async function pushAllowed() {
  return (await Notifications.getPermissionsAsync()).granted;
}

/** The "all set" sheet: only if notifications are off, Android can still ask, and we never asked on this device. */
export async function shouldOfferPush() {
  const p = await Notifications.getPermissionsAsync();
  return !p.granted && p.canAskAgain && !(await SecureStore.getItemAsync(ASKED));
}

/** The one re-ask banner on Manage: we asked before, the answer was no, and the banner hasn't been used yet. */
export async function shouldReaskPush() {
  const p = await Notifications.getPermissionsAsync();
  return !p.granted && !!(await SecureStore.getItemAsync(ASKED)) && !(await SecureStore.getItemAsync(REASKED));
}

export const markPushAsked = () => SecureStore.setItemAsync(ASKED, '1');
export const markPushReasked = () => SecureStore.setItemAsync(REASKED, '1');

/**
 * Turn on: Android's prompt if it can still ask, otherwise the app's system notification settings. Returns whether
 * notifications are on now (always false after opening settings; the screen re-checks when the app comes back).
 */
export async function turnOnPush(request: Request) {
  await markPushAsked();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) {
    await registerIfAllowed(request);
    return true;
  }
  if (!current.canAskAgain) {
    await Linking.openSettings();
    return false;
  }
  // Android 13+ needs a channel before it will show the permission prompt.
  await ensureChannels();
  const { granted } = await Notifications.requestPermissionsAsync();
  if (granted) await registerIfAllowed(request);
  return granted;
}

/** Re-runs `check` whenever the app returns to the foreground (e.g. back from system settings). */
export function useOnForeground(check: () => void) {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') check();
    });
    return () => sub.remove();
  }, [check]);
}

// ---- Session -----------------------------------------------------------------------

/** On sign-out: stop sending this account's notifications to this device. */
export async function forgetPushToken(accessToken: string | null) {
  if (!saved || !accessToken) return;
  await fetch(`${API_URL}/push-tokens`, {
    method: 'DELETE',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ token: saved }),
  }).catch(() => undefined);
  saved = null;
}

/** While signed in: keeps the token saved, refreshes Alerts when a push arrives, and opens a tapped one's screen. */
export function usePush(ready: boolean, request: Request) {
  useEffect(() => {
    if (!ready) return;
    registerIfAllowed(request).catch((e: unknown) => {
      if (__DEV__) console.warn('[push] saving the token failed', e instanceof Error ? e.message : e);
    });
  }, [ready, request]);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener(() => queryClient.invalidateQueries({ queryKey: ['alerts'] }));
    return () => sub.remove();
  }, []);

  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !response) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const data = response.notification.request.content.data ?? {};
    if (typeof data.notificationId === 'string') {
      request('/alerts/read', { method: 'POST', body: JSON.stringify({ id: data.notificationId }) })
        .then(() => queryClient.invalidateQueries({ queryKey: ['alerts'] }))
        .catch(() => undefined);
    }
    if (typeof data.url === 'string' && data.url.startsWith('/')) router.push(data.url as Href);
  }, [ready, response, request]);
}
