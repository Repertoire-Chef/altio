import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { isCancel, useAuth } from '@/auth/AuthProvider';
import { SeekerSignInError, useSeekerAvailable } from '@/auth/seeker';
import { Button } from '@/components/Button';
import { Dim, Note } from '@/components/Feedback';
import { Toast } from '@/components/Toast';
import { BrandMark, GoogleIcon, MailIcon } from '@/components/icons';
import { skies } from '@/constants/skies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { useWaitStages } from '@/hooks/useWaitStages';
import { haptic } from '@/lib/haptics';
import { colors, easings, radii, spacing, type } from '@/theme';

type Phase = 'idle' | 'busy' | 'ok' | 'leave' | 'error';

/** "Getting your account ready" at 1.8s, slow note at 6s, "use email instead" at 9s (DESIGN.md §7.5). */
const WAIT_MARKS = [1800, 6000, 9000] as const;
/** Success: hold "You're in", then zoom the sky / fade to paper, then Home. */
const OK_HOLD = 1400;
const LEAVE_MS = 1200;

/** Welcome — design/screens/Main.dc.html, Login-Google-Button*.dc.html */
export default function Welcome() {
  const { signInWithGoogle, signInWithSeeker, finishSignIn } = useAuth();
  const seekerAvailable = useSeekerAvailable();
  const [seekerStage, setSeekerStage] = useState<'open' | 'sign' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [via, setVia] = useState<'google' | 'seeker'>('google');
  const pad = useEdgePadding(64, spacing.authBottom);
  const [phase, setPhase] = useState<Phase>('idle');
  const { stage, start, stop } = useWaitStages(WAIT_MARKS);
  const focused = useRef(true);
  const reduced = useReducedMotion();

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      focused.current = true;
      return () => {
        focused.current = false;
      };
    }, []),
  );

  // The wait starts when the browser hands back to the app, not while the user is choosing an account.
  useEffect(() => {
    if (phase !== 'busy') return;
    let away = AppState.currentState !== 'active';
    const fallback = setTimeout(() => {
      if (!away) start();
    }, 2000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') away = true;
      else if (away) {
        away = false;
        start();
      }
    });
    return () => {
      clearTimeout(fallback);
      sub.remove();
    };
  }, [phase, start]);

  // Success → hold the tick, then leave, then let the navigator show Home.
  useEffect(() => {
    if (phase === 'ok') {
      const t = setTimeout(() => setPhase('leave'), OK_HOLD);
      return () => clearTimeout(t);
    }
    if (phase === 'leave') {
      const t = setTimeout(finishSignIn, LEAVE_MS);
      return () => clearTimeout(t);
    }
  }, [phase, finishSignIn]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const seeker = async () => {
    setToast(null);
    setSeekerStage('open');
    try {
      await signInWithSeeker(setSeekerStage);
      setVia('seeker');
      setSeekerStage(null);
      haptic.success();
      setPhase('ok');
    } catch (e) {
      setSeekerStage(null);
      haptic.warning();
      const kind = e instanceof SeekerSignInError ? e.kind : 'failed';
      setToast(
        kind === 'no-wallet'
          ? 'No Seeker wallet found'
          : kind === 'cancelled'
            ? 'Sign-in cancelled'
            : 'Couldn’t sign you in with Seeker. Try again.',
      );
    }
  };

  const google = async () => {
    setPhase('busy');
    try {
      await signInWithGoogle();
      stop();
      // Finished while the user was on the Email screen: no animation to show.
      if (!focused.current) return finishSignIn();
      haptic.success();
      setVia('google');
      setPhase('ok');
    } catch (e) {
      stop();
      if (isCancel(e)) return setPhase('idle');
      if (__DEV__) console.warn('Google sign-in failed', e);
      haptic.warning();
      setPhase('error');
    }
  };

  // Leaving: sky zooms 1 → 1.12 over 1.6s, page fades out and drops 16pt, a paper veil fades in.
  const leave = useSharedValue(0);
  useEffect(() => {
    leave.set(phase === 'leave' ? 1 : 0);
  }, [phase, leave]);
  const skyStyle = useAnimatedStyle(() => ({
    transform: [{ scale: reduced ? 1 : withTiming(1 + leave.get() * 0.12, { duration: 1600, easing: easings.reveal }) }],
  }));
  const pageStyle = useAnimatedStyle(() => ({
    opacity: withTiming(1 - leave.get(), { duration: 500 }),
    transform: [{ translateY: reduced ? 0 : withTiming(leave.get() * 16, { duration: 600, easing: easings.standard }) }],
  }));
  const veilStyle = useAnimatedStyle(() => ({
    opacity: withDelay(600, withTiming(leave.get(), { duration: 600 })),
  }));

  const busy = phase === 'busy';
  const seekerBusy = seekerStage !== null;
  const done = phase === 'ok' || phase === 'leave';
  const error = phase === 'error';
  const offerEmail = error || (busy && stage >= 3);
  const note = error
    ? 'We couldn’t finish signing you in with Google. Please try again.'
    : busy && stage >= 3
      ? 'This is taking longer than usual. You can wait, or use email instead.'
      : busy && stage === 2
        ? 'Taking a little longer than usual…'
        : null;

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.sky, skyStyle]}>
        <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '20%' }} />
      </Animated.View>
      <View style={styles.fade} />

      <Animated.View style={[styles.content, pad, pageStyle]}>
        <View style={styles.brandRow}>
          <BrandMark />
          <Text style={[type.brand, { color: colors.white }]}>[Brand]</Text>
        </View>

        <View style={styles.spacer} />

        <View style={styles.copy}>
          <Text role="heading" style={[type.hero, { color: colors.ink }]}>
            Every market.{'\n'}One account.
          </Text>
          <Text style={[type.lead, styles.lead]}>
            Global stocks, ETFs and commodities, with vaults and SIPs that invest while you live your life.
          </Text>
        </View>

        <View style={styles.actions}>
          {seekerAvailable ? (
            <Button
              label="Continue with Seeker"
              status={seekerBusy ? 'busy' : done && via === 'seeker' ? 'done' : 'idle'}
              busyLabel={seekerStage === 'sign' ? 'Signing you in' : 'Opening your wallet'}
              doneLabel="You’re in"
              gap={12}
              leading={
                <View style={styles.googleBadge}>
                  <Image source={require('../../../assets/images/logos/solana-mark.png')} style={styles.solana} contentFit="contain" />
                </View>
              }
              onPress={seeker}
            />
          ) : null}
          <Dim on={seekerBusy}>
            <Button
              label={error ? 'Try Google again' : 'Continue with Google'}
              variant={seekerAvailable ? 'secondary' : 'primary'}
              status={busy ? 'busy' : done && via === 'google' ? 'done' : 'idle'}
              busyLabel={stage === 0 ? 'Signing you in' : stage === 1 ? 'Getting your account ready' : 'Still signing you in'}
              doneLabel="You’re in"
              gap={12}
              leading={
                <View style={styles.googleBadge}>
                  <GoogleIcon />
                </View>
              }
              onPress={google}
            />
          </Dim>
          {note ? <Note text={note} tone={error ? 'dark' : 'soft'} /> : null}
          <Dim on={(busy && !offerEmail) || done || seekerBusy}>
            <Button
              label={offerEmail ? 'Use email instead' : 'Continue with email'}
              variant="secondary"
              gap={10}
              leading={<MailIcon />}
              onPress={() => router.push('/email')}
            />
          </Dim>
          <Dim on={busy || done || seekerBusy}>
            <Text style={[type.legal, styles.legal]}>
              By continuing you agree to our <Text style={styles.link}>Terms</Text> and{' '}
              <Text style={styles.link}>Privacy Policy</Text>.
            </Text>
          </Dim>
        </View>
      </Animated.View>
      {toast ? <Toast message={toast} top={Math.max(60, pad.paddingTop + 4)} icon="alertCircle" /> : null}
      <Animated.View pointerEvents="none" style={[styles.veil, veilStyle]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: 600, overflow: 'hidden' },
  fade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 400,
    height: 200,
    backgroundImage: `linear-gradient(to bottom, ${colors.paperClear} 0%, ${colors.paperHaze} 60%, ${colors.paper} 100%)`,
  },
  content: { flex: 1, paddingHorizontal: spacing.screenX },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  spacer: { flex: 1 },
  copy: { gap: 14, paddingBottom: 36 },
  lead: { color: colors.bodyMuted, maxWidth: 320 },
  actions: { gap: 12 },
  googleBadge: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solana: { width: 16, height: 16 },
  legal: { marginTop: 8, color: colors.caption, textAlign: 'center' },
  link: { color: colors.ink, textDecorationLine: 'underline' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: colors.paper },
});
