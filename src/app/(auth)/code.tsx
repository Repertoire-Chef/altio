import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { CodeInput } from '@/components/CodeInput';
import { StepSky } from '@/components/StepSky';
import { TextLink } from '@/components/TextLink';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { RESEND_SECONDS } from '@/mock/auth';
import { colors, spacing, type } from '@/theme';

/** One-time code — design/screens/Code.dc.html */
export default function CodeScreen() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const { sendCode, verifyCode } = useAuth();
  const pad = useEdgePadding(spacing.authTop, spacing.authBottom);
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(RESEND_SECONDS);
  const complete = code.length === 6;
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const resend = async () => {
    setCode('');
    setSeconds(RESEND_SECONDS);
    await sendCode(email);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.content, pad]}>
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
          <CodeInput value={code} onChange={setCode} />
          {seconds > 0 ? (
            <Text style={[type.small, styles.resend]}>
              Didn’t get it? Resend in <Text style={styles.timer}>0:{String(seconds).padStart(2, '0')}</Text>
            </Text>
          ) : (
            <TextLink prefix="Didn’t get it?" link="Resend code" role="button" onPress={resend} style={styles.resendRow} />
          )}
        </View>

        <View style={styles.spacer} />

        <View style={styles.footer}>
          <Button label="Verify and continue" disabled={!complete} onPress={() => verifyCode(email, code)} />
          <TextLink prefix="Wrong address?" link="Change email" onPress={() => router.back()} style={styles.center} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { flex: 1, paddingHorizontal: spacing.screenX, gap: 24 },
  heading: { gap: 8 },
  strong: { color: colors.ink, fontFamily: type.smallStrong.fontFamily },
  legend: { color: colors.ink2, marginBottom: 8 },
  resend: { color: colors.caption, marginTop: 16 },
  resendRow: { marginTop: 16 },
  timer: { color: colors.ink, fontFamily: type.smallStrong.fontFamily, fontVariant: ['tabular-nums'] },
  spacer: { flex: 1 },
  footer: { gap: 14 },
  center: { justifyContent: 'center' },
});
