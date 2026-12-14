import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { NotificationSettings } from '../../shared/api';
import { useNotificationSettings, useUpdateNotificationSettings } from '@/api/alerts';
import { queryClient, useMe } from '@/api/queries';
import { useAuth } from '@/auth/AuthProvider';
import { BackButton } from '@/components/BackButton';
import { Icon } from '@/components/icons/Icon';
import { Switch } from '@/components/Switch';
import { Tap } from '@/components/Tap';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { shortAddress } from '@/lib/address';
import { colors, radii, sizes, spacing, type } from '@/theme';

const COPIED_MS = 1600;

/** Profile — design/screens/Profile.dc.html, DESIGN.md §6.11. Opened from the Profile button on Home. */
export default function ProfileScreen() {
  const { paddingTop, paddingBottom } = useEdgePadding(56, 40);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));
  const { session, signOut } = useAuth();
  const me = useMe(true).data;
  const name = me?.name ?? '';
  const email = me?.email ?? session?.email ?? '';
  const address = me?.wallet?.address ?? session?.walletAddress ?? null;

  const settings = useNotificationSettings().data;
  const update = useUpdateNotificationSettings();
  const toggle = (key: keyof NotificationSettings) => (v: boolean) => update.mutate({ [key]: v });

  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  const [leaving, setLeaving] = useState(false);
  const out = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await signOut();
      queryClient.clear();
    } finally {
      setLeaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton variant="solid" />
      </View>

      <View style={styles.who}>
        <View style={styles.avatar}>
          <Text style={[type.cardMoney, styles.white]}>{name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={styles.whoText}>
          <Text style={[type.sheetTitle, styles.ink]}>{name}</Text>
          {email ? <Text style={[type.small, styles.ink3]}>{email}</Text> : null}
        </View>
      </View>

      <Text style={[type.label, styles.ink3, styles.label]}>NOTIFICATIONS</Text>
      <View style={styles.card}>
        <SwitchRow title="Missed & low cash" note="Recommended" value={settings?.missed ?? true} onChange={toggle('missed')} first />
        <SwitchRow title="Payments done" value={settings?.paid ?? true} onChange={toggle('paid')} />
        <SwitchRow title="Money arrived" value={settings?.money ?? true} onChange={toggle('money')} />
      </View>

      <Text style={[type.label, styles.ink3, styles.label]}>ACCOUNT</Text>
      <View style={styles.card}>
        <Tap feedback="row" role="button" accessibilityLabel="Copy wallet address" onPress={copy} style={styles.row} pressedStyle={styles.rowPressed}>
          <Text style={[type.rowTitle, styles.ink, styles.flex]}>Wallet address</Text>
          {copied ? (
            <Text style={[type.smallStrong, styles.copied]}>Copied</Text>
          ) : (
            <Text style={[type.small, styles.ink3]}>{address ? shortAddress(address) : ''}</Text>
          )}
          <Icon name="copy" size={18} color={colors.ink4} />
        </Tap>
        <View style={[styles.row, styles.rowLine]}>
          <Text style={[type.rowTitle, styles.ink, styles.flex]}>Sign-in</Text>
          {/* The design shows "Google"; email sign-in shows "Email", Seeker sign-in "Seeker". */}
          <Text style={[type.small, styles.ink3]}>{session?.method === 'google' ? 'Google' : session?.method === 'seeker' ? 'Seeker' : 'Email'}</Text>
        </View>
      </View>

      <Text style={[type.label, styles.ink3, styles.label]}>HELP</Text>
      <View style={styles.card}>
        {/* PLACEHOLDER: Help and Terms & privacy have no pages yet. */}
        <LinkRow title="Help" first />
        <LinkRow title="Terms & privacy" />
      </View>

      <Tap feedback="button" role="button" onPress={out} disabled={leaving} style={styles.signOut} pressedStyle={styles.signOutPressed}>
        <Text style={[type.button, styles.signOutText]}>Sign out</Text>
      </Tap>
    </ScrollView>
  );
}

function SwitchRow({ title, note, value, onChange, first }: { title: string; note?: string; value: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  return (
    <View style={[styles.row, !first && styles.rowLine]}>
      <View style={styles.flex}>
        <Text style={[type.rowTitle, styles.ink]}>{title}</Text>
        {note ? <Text style={[type.caption, styles.ink3]}>{note}</Text> : null}
      </View>
      <Switch value={value} onChange={onChange} label={title} />
    </View>
  );
}

function LinkRow({ title, first }: { title: string; first?: boolean }): ReactNode {
  return (
    <View style={[styles.row, !first && styles.rowLine]}>
      <Text style={[type.rowTitle, styles.ink, styles.flex]}>{title}</Text>
      <Icon name="chevronRight" size={18} strokeWidth={2} color={colors.ink4} />
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  white: { color: colors.white },
  flex: { flex: 1, gap: 2 },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, gap: 12 },
  header: { flexDirection: 'row' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 8, paddingBottom: 10 },
  avatar: { width: 56, height: 56, borderRadius: radii.pill, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  whoText: { gap: 2 },
  label: { paddingHorizontal: 4 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowPressed: { backgroundColor: colors.rowPressed },
  copied: { color: colors.paleSkyText, backgroundColor: colors.paleSky, paddingVertical: 3, paddingHorizontal: 10, borderRadius: radii.pill, overflow: 'hidden' },
  signOut: {
    marginTop: 8,
    height: sizes.button,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.stopBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutPressed: { backgroundColor: colors.rowPressed },
  signOutText: { color: colors.down },
});
