import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { isValidEmail, useAuth } from '@/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Dim, Note } from '@/components/Feedback';
import { ArrowRightIcon } from '@/components/icons';
import { StepSky } from '@/components/StepSky';
import { TextLink } from '@/components/TextLink';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { useWaitStages } from '@/hooks/useWaitStages';
import { colors, easings, radii, shadows, sizes, spacing, type } from '@/theme';

type Phase = 'idle' | 'busy' | 'ok' | 'leave' | 'error';

/** Slow notes at ~5s and ~8.5s (DESIGN.md §7.5). */
const WAIT_MARKS = [5000, 8500] as const;
/** "Code sent" stays this long, then the content slides left and fades (0.5s). */
const OK_HOLD = 1000;
const LEAVE_MS = 500;

/** Email entry — design/screens/Email.dc.html, Login-Email-Send*.dc.html */
export default function EmailScreen() {
  const { sendCode } = useAuth();
  const pad = useEdgePadding(spacing.authTop, spacing.authBottom);
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const { stage, start, stop } = useWaitStages(WAIT_MARKS);
  const reduced = useReducedMotion();
  const valid = isValidEmail(email);
  const busy = phase === 'busy';
  const done = phase === 'ok' || phase === 'leave';
  const error = phase === 'error';
  const locked = busy || done;

  // Coming back from the Code screen ("Change email") starts fresh.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark');
      setPhase((p) => (p === 'leave' || p === 'ok' ? 'idle' : p));
    }, []),
  );

  useEffect(() => {
    if (phase === 'ok') {
      const t = setTimeout(() => setPhase('leave'), OK_HOLD);
      return () => clearTimeout(t);
    }
    if (phase === 'leave') {
      const t = setTimeout(() => router.push({ pathname: '/code', params: { email: email.trim() } }), LEAVE_MS);
      return () => clearTimeout(t);
    }
  }, [phase, email]);

  const submit = async () => {
    if (!valid || locked) return;
    setPhase('busy');
    start();
    try {
      await sendCode(email.trim());
      setPhase('ok');
    } catch (e) {
      if (__DEV__) console.warn('sendCode failed', e);
      setPhase('error');
    } finally {
      stop();
    }
  };

  const leave = useSharedValue(0);
  useEffect(() => {
    leave.set(phase === 'leave' ? 1 : 0);
  }, [phase, leave]);
  const contentStyle = useAnimatedStyle(() => {
    const out = leave.get() === 1;
    return {
      opacity: out ? withTiming(0, { duration: 400 }) : 1,
      transform: [{ translateX: out && !reduced ? withTiming(-30, { duration: LEAVE_MS, easing: easings.standard }) : 0 }],
    };
  });

  const note = error
    ? 'We couldn’t send the code. Check your connection and try again.'
    : busy && stage >= 2
      ? 'Your connection seems slow. We’ll keep trying — the code may take a minute to arrive.'
      : busy && stage === 1
        ? 'This is taking a little longer than usual…'
        : null;

  return (
    <View style={styles.screen}>
      <Animated.View style={[styles.content, pad, contentStyle]}>
        <BackButton />
        <StepSky step="Step 1 of 2" focusY="30%" />

        <View style={styles.heading}>
          <Text role="heading" style={[type.title, { color: colors.ink }]}>
            What’s your email?
          </Text>
          <Text style={[type.lead, { color: colors.bodyMuted }]}>We’ll send you a 6-digit code to sign in.</Text>
        </View>

        <View style={styles.field}>
          <Text nativeID="email-label" style={[type.fieldLabel, { color: colors.ink2 }]}>
            Email address
          </Text>
          <View style={[styles.input, focused && !locked && styles.inputFocused, locked && styles.inputLocked, error && styles.inputError]}>
            <TextInput
              aria-labelledby="email-label"
              value={email}
              onChangeText={(t) => {
                // Locked while sending. Not `editable={false}`: on Android that drops focus and closes
                // the keyboard, which makes the whole screen jump down.
                if (locked) return;
                setEmail(t);
                if (error) setPhase('idle');
              }}
              caretHidden={locked}
              contextMenuHidden={locked}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onSubmitEditing={submit}
              placeholder="you@example.com"
              placeholderTextColor={colors.placeholder}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="send"
              autoFocus
              style={[type.input, styles.inputText, locked && styles.inputTextLocked]}
            />
          </View>
          {!valid && email.length > 3 ? (
            <Text style={[type.small, { color: colors.caption }]}>Enter a full address, like name@example.com</Text>
          ) : null}
        </View>

        <View style={styles.spacer} />

        <View style={styles.footer}>
          {note ? <Note text={note} tone={error ? 'dark' : 'soft'} icon /> : null}
          <Button
            label={error ? 'Try again' : 'Send code'}
            disabled={!valid}
            status={busy ? 'busy' : done ? 'done' : 'idle'}
            busyLabel={stage === 0 ? 'Sending code' : 'Still sending'}
            doneLabel="Code sent"
            onPress={submit}
            trailing={(c) => <ArrowRightIcon color={c} />}
          />
          <Dim on={locked}>
            <TextLink prefix="Prefer Google?" link="Continue with Google" onPress={() => router.back()} style={styles.center} />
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
  field: { gap: 8 },
  input: {
    height: sizes.field,
    paddingHorizontal: 18,
    borderRadius: radii.field,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  inputText: { flex: 1, padding: 0, color: colors.ink },
  inputFocused: { borderColor: colors.ink, boxShadow: shadows.focusRing },
  inputLocked: { backgroundColor: colors.fieldLocked },
  inputError: { borderColor: colors.error },
  inputTextLocked: { color: colors.fieldLockedText },
  spacer: { flex: 1 },
  footer: { gap: 14 },
  center: { justifyContent: 'center' },
});
