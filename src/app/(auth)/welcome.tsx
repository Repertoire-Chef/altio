import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { googleSignIn, useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { BrandMark, GoogleIcon, MailIcon } from '@/components/icons';
import { skies } from '@/constants/skies';
import { useErrorToast } from '@/components/Toast';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, radii, spacing, type } from '@/theme';

/** Welcome — design/screens/Main.dc.html */
export default function Welcome() {
  const { signInWithGoogle } = useAuth();
  const pad = useEdgePadding(64, spacing.authBottom);
  const [toast, showError] = useErrorToast(pad.paddingTop);
  useFocusEffect(useCallback(() => setStatusBarStyle('light'), []));

  return (
    <View style={styles.screen}>
      <Image source={skies.day} style={styles.sky} contentFit="cover" contentPosition={{ left: '50%', top: '20%' }} />
      <View style={styles.fade} />

      <View style={[styles.content, pad]}>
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
          <Button
            label="Continue with Google"
            gap={12}
            leading={
              <View style={styles.googleBadge}>
                <GoogleIcon />
              </View>
            }
            onPress={() => googleSignIn(signInWithGoogle, showError)}
          />
          <Button
            label="Continue with email"
            variant="secondary"
            gap={10}
            leading={<MailIcon />}
            onPress={() => router.push('/email')}
          />
          <Text style={[type.legal, styles.legal]}>
            By continuing you agree to our <Text style={styles.link}>Terms</Text> and{' '}
            <Text style={styles.link}>Privacy Policy</Text>.
          </Text>
        </View>
      </View>
      {toast}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: 600 },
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
  legal: { marginTop: 8, color: colors.caption, textAlign: 'center' },
  link: { color: colors.ink, textDecorationLine: 'underline' },
});
