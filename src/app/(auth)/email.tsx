import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, Text, TextInput, View } from 'react-native';

import { googleSignIn, isValidEmail, useAuth } from '@/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { ArrowRightIcon } from '@/components/icons';
import { StepSky } from '@/components/StepSky';
import { TextLink } from '@/components/TextLink';
import { useErrorToast } from '@/components/Toast';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, radii, shadows, sizes, spacing, type } from '@/theme';

/** Email entry — design/screens/Email.dc.html */
export default function EmailScreen() {
  const { sendCode, signInWithGoogle } = useAuth();
  const pad = useEdgePadding(spacing.authTop, spacing.authBottom);
  const [email, setEmail] = useState('');
  const [focused, setFocused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, showError] = useErrorToast(pad.paddingTop);
  const valid = isValidEmail(email);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      await sendCode(email.trim());
      router.push({ pathname: '/code', params: { email: email.trim() } });
    } catch (e) {
      if (__DEV__) console.warn('sendCode failed', e);
      showError('Couldn’t send the code. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <View style={[styles.content, pad]}>
        <BackButton />
        <StepSky step="Step 1 of 2" focusY="30%" />

        <View style={styles.heading}>
          <Text role="heading" style={[type.title, { color: colors.ink }]}>
            What’s your email?
          </Text>
          <Text style={[type.lead, { color: colors.bodyMuted }]}>We’ll send you a 6-digit code for verification.</Text>
        </View>

        <View style={styles.field}>
          <Text nativeID="email-label" style={[type.fieldLabel, { color: colors.ink2 }]}>
            Email address
          </Text>
          <View style={[styles.input, focused && styles.inputFocused]}>
            <TextInput
            aria-labelledby="email-label"
            value={email}
            onChangeText={setEmail}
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
            style={[type.input, styles.inputText]}
            />
          </View>
          {!valid && email.length > 3 ? (
            <Text style={[type.small, { color: colors.caption }]}>Enter a full address, like name@example.com</Text>
          ) : null}
        </View>

        <View style={styles.spacer} />

        <View style={styles.footer}>
          <Button
            label="Send code"
            disabled={!valid}
            onPress={submit}
            trailing={(c) => <ArrowRightIcon color={c} />}
          />
          <TextLink prefix="Prefer Google?" link="Continue with Google" onPress={() => googleSignIn(signInWithGoogle, showError)} style={styles.center} />
        </View>
      </View>
      {toast}
    </KeyboardAvoidingView>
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
  spacer: { flex: 1 },
  footer: { gap: 14 },
  center: { justifyContent: 'center' },
});
