import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { useAuth } from '@/auth/AuthProvider';
import { RESEND_SECONDS } from '@/auth/constants';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { CodeInput, type CodeState } from '@/components/CodeInput';
import { Dim, Swap } from '@/components/Feedback';
import { StepSky } from '@/components/StepSky';
import { TextLink } from '@/components/TextLink';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { useWaitStages } from '@/hooks/useWaitStages';
import { haptic } from '@/lib/haptics';
import { colors, easings, spacing, type } from '@/theme';

/**
 * idle = typing · busy = checking · ok/leave = signed in · wrong = shake ·
 * cleared = boxes emptied after a wrong code · resendFailed = couldn't send a new code.
 */
type Phase = 'idle' | 'busy' | 'ok' | 'leave' | 'wrong' | 'cleared' | 'resendFailed';

/** Slow messages at ~5s and ~8.5s (DESIGN.md §7.5). */
const WAIT_MARKS = [5000, 8500] as const;
/** Wrong code stays on screen this long before the boxes clear. */
const WRONG_HOLD = 1400;
/** "Verified" stays this long, then the page slides left and fades, then Home. */
const OK_HOLD = 1300;
const LEAVE_MS = 800;
const LENGTH = 6;

/** One-time code — design/screens/Code.dc.html, Login-Code-Verify*.dc.html */
export default function CodeScreen() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const { sendCode, verifyCode, finishSignIn } = useAuth();
  const pad = useEdgePadding(spacing.authTop, spacing.authBottom);
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const [phase, setPhase] = useState<Phase>('idle');
  const { stage, start, stop } = useWaitStages(WAIT_MARKS);
  const reduced = useReducedMotion();
  const busy = phase === 'busy';
  const done = phase === 'ok' || phase === 'leave';
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  useEffect(() => {
    const next: Partial<Record<Phase, [number, () => void]>> = {
      ok: [OK_HOLD, () => setPhase('leave')],
      leave: [LEAVE_MS, finishSignIn],
      wrong: [
        WRONG_HOLD,
        () => {
          setCode('');
          setPhase('cleared');
        },
      ],
    };
    const step = next[phase];
    if (!step) return;
    const t = setTimeout(step[1], step[0]);
    return () => clearTimeout(t);
  }, [phase, finishSignIn]);

  const verify = async (value: string) => {
    if (value.length !== LENGTH || busy || done) return;
    setPhase('busy');
    start();
    try {
      await verifyCode(email, value);
      haptic.success();
      setPhase('ok');
    } catch (e) {
      if (__DEV__) console.warn('verifyCode failed', e);
      haptic.warning();
      setPhase('wrong');
    } finally {
      stop();
    }
  };

  // Verification starts by itself on the 6th digit.
  const onChange = (value: string) => {
    setCode(value);
    if (phase === 'cleared' || phase === 'resendFailed') setPhase('idle');
    if (value.length === LENGTH) verify(value);
  };

  const resend = async () => {
    setCode('');
    setPhase('idle');
    setSeconds(RESEND_SECONDS);
    try {
      await sendCode(email);
    } catch (e) {
      if (__DEV__) console.warn('resend failed', e);
      setPhase('resendFailed');
    }
  };

  const leave = useSharedValue(0);
  useEffect(() => {
    leave.set(phase === 'leave' ? 1 : 0);
  }, [phase, leave]);
  const contentStyle = useAnimatedStyle(() => {
    const out = leave.get() === 1;
    return {
      opacity: out ? withDelay(300, withTiming(0, { duration: 400 })) : 1,
      transform: [
        { translateX: out && !reduced ? withDelay(300, withTiming(-30, { duration: 500, easing: easings.standard })) : 0 },
      ],
    };
  });

  const boxes: CodeState = busy ? 'checking' : done ? 'right' : phase === 'wrong' ? 'wrong' : 'idle';
  const status: { text: string; warn?: boolean } | null =
    phase === 'wrong'
      ? { text: 'That code didn’t work. Check the email and try again.', warn: true }
      : phase === 'cleared'
        ? { text: 'Enter the code again, or resend a new one.', warn: true }
        : phase === 'resendFailed'
          ? { text: 'We couldn’t send the code. Check your connection and try again.', warn: true }
          : busy
            ? {
                text:
                  stage === 0
                    ? 'Checking your code'
                    : stage === 1
                      ? 'Taking a little longer than usual…'
                      : 'Your connection seems slow. Hang on — we’ll keep checking.',
              }
            : done
              ? { text: 'Signed in. Taking you home…' }
              : null;
  const canResend = seconds <= 0 && !busy && !done && phase !== 'wrong';

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.content, pad, contentStyle]}>
        <BackButton />
        <StepSky step="Step 2 of 2" focusY="62%" />

        <View style={styles.heading}>
          <Text role="heading" style={[type.title, { color: colors.ink }]}>
            Check your inbox
          </Text>
          <Text style={[type.lead, { color: colors.bodyMuted }]}>
            Enter the 6-digit code we sent to <Text style={styles.strong}>{email}</Text>
          </Text>
        </View>

        <View>
          <Text style={[type.fieldLabel, styles.legend]}>Verification code</Text>
          <CodeInput value={code} onChange={onChange} state={boxes} length={LENGTH} />
          {status ? (
            <Swap key={status.text}>
              <Text role="status" aria-live="polite" style={[type.small, styles.status, { color: status.warn ? colors.error : colors.caption }]}>
                {status.text}
              </Text>
            </Swap>
          ) : null}
          {(!status || phase === 'cleared' || phase === 'resendFailed') &&
            (canResend ? (
              <TextLink prefix="Didn’t get it?" link="Resend code" role="button" onPress={resend} style={styles.resendRow} />
            ) : !status ? (
              <Text style={[type.small, styles.resend]}>
                Didn’t get it? Resend in <Text style={styles.timer}>0:{String(seconds).padStart(2, '0')}</Text>
              </Text>
            ) : null)}
        </View>

        <View style={styles.spacer} />

        <View style={styles.footer}>
          <Button
            label="Verify and continue"
            disabled={code.length !== LENGTH && !busy && !done}
            status={busy ? 'busy' : done ? 'done' : 'idle'}
            busyLabel={stage === 0 ? 'Verifying' : 'Still verifying'}
            doneLabel="Verified"
            onPress={() => verify(code)}
          />
          <Dim on={busy || done}>
            <TextLink prefix="Wrong address?" link="Change email" onPress={() => router.back()} style={styles.center} />
          </Dim>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { flex: 1, paddingHorizontal: spacing.screenX, gap: 24 },
  heading: { gap: 8 },
  strong: { color: colors.ink, fontFamily: type.smallStrong.fontFamily },
  legend: { color: colors.ink2, marginBottom: 8 },
  resend: { color: colors.caption, marginTop: 16 },
  status: { marginTop: 16, lineHeight: 19 },
  resendRow: { marginTop: 16 },
  timer: { color: colors.ink, fontFamily: type.smallStrong.fontFamily, fontVariant: ['tabular-nums'] },
  spacer: { flex: 1 },
  footer: { gap: 14 },
  center: { justifyContent: 'center' },
});
