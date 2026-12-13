import {
  PrivyProvider,
  useEmbeddedSolanaWallet,
  useLoginWithEmail,
  useLoginWithOAuth,
  usePrivy,
} from '@privy-io/expo';
import { forgetPushToken } from '@/notifications/push';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Sign-in with Privy: Google OAuth, or email + 6-digit one-time code.
 * Every user gets an embedded Solana wallet on first sign-in (never shown in the UI).
 * Screens only use this hook, so they don't depend on Privy directly.
 */
/** `method`: how the user signs in (Profile → Sign-in): Google if a Google account is linked, else email. */
export type Session = { email: string | null; userId: string; walletAddress: string | null; method: 'google' | 'email' };
type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  status: Status;
  session: Session | null;
  signInWithGoogle: () => Promise<void>;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  /**
   * Sign-in screens play a short success animation before Home appears (DESIGN.md §7.5).
   * Signing in holds the switch to the signed-in screens until the screen calls this.
   */
  finishSignIn: () => void;
  signOut: () => Promise<void>;
  /** Privy access token for calls to our backend. */
  getAccessToken: () => Promise<string | null>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const APP_ID = process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? '';
const CLIENT_ID = process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID ?? '';

export function AuthProvider({ children }: { children: ReactNode }) {
  return (
    <PrivyProvider
      appId={APP_ID}
      clientId={CLIENT_ID}
      config={{ embedded: { solana: { createOnLogin: 'users-without-wallets' } } }}>
      <AuthBridge>{children}</AuthBridge>
    </PrivyProvider>
  );
}

function AuthBridge({ children }: { children: ReactNode }) {
  const { isReady, user, logout, getAccessToken } = usePrivy();
  const email = useLoginWithEmail();
  const oauth = useLoginWithOAuth();
  const solana = useEmbeddedSolanaWallet();
  const [holding, setHolding] = useState(false);

  // Safety net: never keep a signed-in user on the sign-in screens for long.
  const stuck = holding && !!user;
  useEffect(() => {
    if (!stuck) return;
    const t = setTimeout(() => setHolding(false), 6000);
    return () => clearTimeout(t);
  }, [stuck]);

  // Safety net: create the Solana wallet if the user somehow has none.
  const needsWallet = !!user && solana.status === 'not-created';
  useEffect(() => {
    if (needsWallet && solana.create) solana.create().catch(() => {});
  }, [needsWallet, solana]);

  const session = useMemo<Session | null>(() => {
    if (!user) return null;
    let mail: string | null = null;
    let method: Session['method'] = 'email';
    for (const a of user.linked_accounts) {
      if (a.type === 'email') mail = a.address;
      else if (a.type === 'google_oauth') {
        method = 'google';
        if (!mail) mail = a.email;
      }
    }
    const wallet = solana.wallets?.[0]?.address ?? null;
    return { email: mail, userId: user.id, walletAddress: wallet, method };
  }, [user, solana.wallets]);

  // Development check: who is signed in, their wallet, and whether a backend token is available.
  useEffect(() => {
    if (!__DEV__ || !session) return;
    getAccessToken().then((t) =>
      console.log('[auth]', JSON.stringify({ ...session, wallet: solana.status, accessToken: t ? `${t.length} chars` : null })),
    );
  }, [session, solana.status, getAccessToken]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !isReady ? 'loading' : user && !holding ? 'signedIn' : 'signedOut',
      session,
      signInWithGoogle: async () => {
        setHolding(true);
        try {
          // The browser returns to this link, and Expo Router navigates to it. The default ('/')
          // rebuilt the sign-in screens and wiped Welcome's "Signing you in" state, so come back
          // to the screen the user is already on.
          await oauth.login({ provider: 'google', redirectUri: '/welcome' });
        } catch (e) {
          setHolding(false);
          throw e;
        }
      },
      sendCode: async (address) => {
        await email.sendCode({ email: address.trim() });
      },
      verifyCode: async (address, code) => {
        setHolding(true);
        try {
          await email.loginWithCode({ email: address.trim(), code });
        } catch (e) {
          setHolding(false);
          throw e;
        }
      },
      finishSignIn: () => setHolding(false),
      signOut: async () => {
        await forgetPushToken(await getAccessToken().catch(() => null));
        await logout();
      },
      getAccessToken,
    }),
    [isReady, user, holding, session, oauth, email, logout, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Closing the Google browser sheet is not an error. */
export const isCancel = (e: unknown) => /cancel|dismiss/i.test(String(e));

/** Same check as Email.dc.html. */
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
