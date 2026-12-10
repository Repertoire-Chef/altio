import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { DepositQR } from '@/components/DepositQR';
import { FrostButton } from '@/components/FrostButton';
import { Icon } from '@/components/icons/Icon';
import { Toast } from '@/components/Toast';
import { skies } from '@/constants/skies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, radii, shadows, sizes, spacing, type } from '@/theme';

const COPIED_MS = 2200;

/** Deposit screen — design/screens/Add-Money.dc.html (+ Add-Money-Copied). */
export default function AddMoney() {
  // The user's Privy Solana wallet. It can be missing for a moment right after the first sign-in,
  // while Privy creates it: keep the layout, leave the QR and address blank, disable the buttons.
  const address = useAuth().session?.walletAddress ?? null;
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async () => {
    if (!address) return;
    await Clipboard.setStringAsync(address);
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.sky, { paddingTop }]}>
        <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '25%' }} />
        <View style={styles.titleRow}>
          <FrostButton icon="chevronLeft" label="Back" iconSize={18} strokeWidth={2} onPress={() => router.back()} />
          <Text role="heading" style={[type.pageTitle, styles.ink]}>
            Add money
          </Text>
        </View>
        <Text style={[type.body, styles.ink, styles.lead]}>Send USDC here. 1 USDC = $1 in your cash.</Text>
        <View style={styles.qrCard}>
          {address ? <DepositQR value={address} /> : <View style={styles.qrBlank} />}
          <View style={styles.network}>
            <View style={styles.networkDot} />
            <Text style={[type.badge, styles.ink, { fontSize: 12 }]}>USDC · Solana network</Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.addrCard}>
          <Text style={[type.label, { color: colors.ink2 }]}>YOUR USDC ADDRESS</Text>
          <Text selectable style={[type.address, styles.ink]}>
            {address ?? ' '}
          </Text>
        </View>
        <View style={styles.warn}>
          <View style={styles.warnIcon}>
            <Icon name="warning" color={colors.paper} />
          </View>
          <View style={styles.warnText}>
            <Text style={[type.itemTitle, { color: colors.paper }]}>Send only USDC on Solana</Text>
            <Text style={[type.small, styles.warnBody]}>
              Other coins, or USDC sent on another network (like Ethereum or Base), can’t be recovered.
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.bar, { paddingBottom }]}>
        <Button
          label={copied ? 'Copied' : 'Copy address'}
          variant={copied ? 'pale' : 'primary'}
          onPress={copy}
          disabled={!address}
          style={styles.barBtn}
          leading={
            copied ? (
              <Icon name="check" size={18} strokeWidth={2.2} color={colors.paleSkyText} />
            ) : (
              <Icon name="copy" size={18} color={address ? colors.white : colors.disabledText} />
            )
          }
        />
        <Button
          label="Share address"
          variant="outline"
          onPress={() => address && Share.share({ message: address })}
          disabled={!address}
          style={styles.barBtn}
          leading={<Icon name="share" size={18} color={address ? colors.ink : colors.disabledText} />}
        />
      </View>

      {copied ? <Toast message="Address copied" top={Math.max(60, paddingTop + 4)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  screen: { flex: 1, backgroundColor: colors.paper, gap: spacing.sectionTight },
  sky: {
    overflow: 'hidden',
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    paddingHorizontal: spacing.screenX,
    paddingBottom: 22,
    gap: 14,
    backgroundColor: colors.skyFallback,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  lead: { lineHeight: 20 },
  qrCard: {
    alignSelf: 'center',
    marginTop: 4,
    padding: 14,
    borderRadius: radii.qr,
    backgroundColor: colors.card,
    boxShadow: shadows.qr,
    alignItems: 'center',
    gap: 10,
  },
  qrBlank: { width: 168, height: 168 },
  network: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
  },
  networkDot: { width: 8, height: 8, borderRadius: radii.pill, backgroundColor: colors.ink },
  body: { paddingHorizontal: spacing.screenX, gap: spacing.sectionTight },
  addrCard: { backgroundColor: colors.card, borderRadius: radii.card, padding: 16, gap: 10 },
  warn: {
    borderRadius: radii.notice,
    backgroundColor: colors.ink,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  warnIcon: { paddingTop: 1 },
  warnText: { flex: 1, gap: 4 },
  warnBody: { color: colors.ink5, lineHeight: 19 },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: spacing.screenX,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line2,
    gap: 8,
  },
  barBtn: { height: sizes.buttonMd },
});
