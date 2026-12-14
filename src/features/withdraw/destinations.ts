import { useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useState } from 'react';

import { useAuth } from '@/auth/AuthProvider';

/**
 * Where a withdrawal goes (DESIGN.md §6.12): the user's Seeker wallet, or a wallet address they saved. Kept on this
 * device, per signed-in user. "Last used" is the default next time.
 */
export type SavedAddress = { id: string; name: string; address: string };
export type Choice = { kind: 'seeker' } | { kind: 'address'; id: string };
type State = { saved: SavedAddress[]; last: Choice | null };

const MAX_SAVED = 15;
const key = (userId: string) => `withdraw_to_${userId.replace(/[^A-Za-z0-9._-]/g, '_')}`;

async function read(userId: string): Promise<State> {
  try {
    const raw = await SecureStore.getItemAsync(key(userId));
    const parsed = raw ? (JSON.parse(raw) as Partial<State>) : {};
    return { saved: Array.isArray(parsed.saved) ? parsed.saved : [], last: parsed.last ?? null };
  } catch {
    return { saved: [], last: null };
  }
}

const write = (userId: string, state: State) => SecureStore.setItemAsync(key(userId), JSON.stringify(state));

/** The user's saved addresses and last choice; reloads whenever the screen comes back into focus. */
export function useDestinations() {
  const userId = useAuth().session?.userId ?? null;
  const [state, setState] = useState<State>({ saved: [], last: null });
  const [ready, setReady] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let live = true;
      read(userId).then((s) => {
        if (!live) return;
        setState(s);
        setReady(true);
      });
      return () => {
        live = false;
      };
    }, [userId]),
  );

  const choose = useCallback(
    async (last: Choice) => {
      if (!userId) return;
      const next = { ...(await read(userId)), last };
      await write(userId, next);
      setState(next);
    },
    [userId],
  );

  return { ...state, ready, choose };
}

/** Saves an address and makes it the choice. An address that is already saved is just selected (and renamed if a name is given). */
export async function saveAddress(userId: string, name: string, address: string): Promise<SavedAddress> {
  const cur = await read(userId);
  const existing = cur.saved.find((s) => s.address === address);
  if (existing) {
    const next = { saved: cur.saved.map((s) => (s.id === existing.id && name ? { ...s, name } : s)), last: { kind: 'address', id: existing.id } as Choice };
    await write(userId, next);
    return next.saved.find((s) => s.id === existing.id)!;
  }
  const entry: SavedAddress = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim(), address };
  await write(userId, { saved: [entry, ...cur.saved].slice(0, MAX_SAVED), last: { kind: 'address', id: entry.id } });
  return entry;
}
