import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { MOCK_GOOGLE_EMAIL } from '@/mock/auth';

/**
 * Mock auth (phase 2). The shape mirrors what Privy will provide in phase 7:
 * Google OAuth, or email + 6-digit one-time code. Any 6 digits are accepted.
 * The session is kept in SecureStore so it survives reloads during development.
 */
export type Session = { email: string; method: 'google' | 'email' };
type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: Status;
  session: Session | null;
  signInWithGoogle: () => Promise<void>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const STORAGE_KEY = 'mock-session';
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Session) : null;
        setSession(saved);
        setStatus(saved ? 'signedIn' : 'signedOut');
      })
      .catch(() => setStatus('signedOut'));
  }, []);

  const start = useCallback(async (next: Session) => {
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
    setStatus('signedIn');
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      session,
      signInWithGoogle: () => start({ email: MOCK_GOOGLE_EMAIL, method: 'google' }),
      sendCode: async () => {
        // Mock: nothing is sent. Phase 7 calls Privy here.
      },
      verifyCode: async (email, code) => {
        if (!/^\d{6}$/.test(code)) throw new Error('Enter all 6 digits');
        await start({ email: email.trim(), method: 'email' });
      },
      signOut: async () => {
        await SecureStore.deleteItemAsync(STORAGE_KEY);
        setSession(null);
        setStatus('signedOut');
      },
    }),
    [status, session, start],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Same check as Email.dc.html. */
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
