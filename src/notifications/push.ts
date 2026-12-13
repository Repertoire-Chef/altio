import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { API_URL } from '@/api/client';

/**
 * Push notifications on the device (the server decides what to send: server/src/notifications.ts).
 * - Permission is asked once, after the user's first SIP starts (`askForPush`).
 * - Whenever permission is on and the user is signed in, this device's Expo push token is saved on the server.
 * - Tapping a notification opens its `url` (e.g. the plan's Manage screen, or Add money).
 */

type Request = <T>(path: string, init?: RequestInit) => Promise<T>;

// Show notifications while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** The token this launch saved on the server, so it is sent once and can be removed on sign-out. */
let saved: string | null = null;

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  // PLACEHOLDER COPY: the channel name shows in Android's notification settings for the app.
  await Notifications.setNotificationChannelAsync('default', { name: 'Payments', importance: AndroidImportance.HIGH });
}

/** Saves this device's push token on the server if notifications are allowed. Never asks. */
export async function registerIfAllowed(request: Request) {
  const { granted } = await Notifications.getPermissionsAsync();
  if (!granted) return;
  await ensureChannel();
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  if (token === saved) return;
  await request('/push-tokens', { method: 'POST', body: JSON.stringify({ token, platform: Platform.OS === 'ios' ? 'ios' : 'android' }) });
  saved = token;
}

/** Asks for permission if the user hasn't been asked yet, then saves the token. */
export async function askForPush(request: Request) {
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && current.canAskAgain) {
    // Android 13+ needs a channel before it will show the permission prompt.
    await ensureChannel();
    await Notifications.requestPermissionsAsync();
  }
  await registerIfAllowed(request);
}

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

/** While signed in: keeps the token saved and opens a tapped notification's screen. */
export function usePush(ready: boolean, request: Request) {
  useEffect(() => {
    if (!ready) return;
    registerIfAllowed(request).catch((e: unknown) => {
      if (__DEV__) console.warn('[push] saving the token failed', e instanceof Error ? e.message : e);
    });
  }, [ready, request]);

  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !response) return;
    const id = response.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const url = response.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
  }, [ready, response]);
}
