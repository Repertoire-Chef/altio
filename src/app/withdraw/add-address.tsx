import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { FrostButton } from '@/components/FrostButton';
import { Tap } from '@/components/Tap';
import { saveAddress } from '@/features/withdraw/destinations';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { isSolanaAddress } from '@/lib/address';
import { haptic } from '@/lib/haptics';
import { colors, radii, spacing, type } from '@/theme';

/** Withdraw → Send to → Add wallet address. design/screens/Withdraw-AddAddress.dc.html */
export default function AddAddress() {
  const { session } = useAuth();
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const own = !!address && address === session?.walletAddress;
  const ok = isSolanaAddress(address) && !own;

  const paste = async () => {
    if (address) return setAddress('');
    const text = (await Clipboard.getStringAsync()).trim();
    if (text) setAddress(text);
    else haptic.warning();
  };

  const save = async () => {
    if (!ok || !session) return;
    setBusy(true);
    await saveAddress(session.userId, name.trim(), address);
    router.back();
  };

  const note = address && !isSolanaAddress(address) ? 'That doesn’t look like a Solana address.' : own ? 'That’s your own Altio wallet.' : null;

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <FrostButton icon="chevronLeft" label="Back" iconSize={18} strokeWidth={2} onPress={() => router.back()} />
        <Text role="heading" style={[type.pageTitle, styles.ink]}>
          Add wallet address
        </Text>
        <View style={styles.field}>
          <Text style={[address ? type.address : type.body, address ? styles.ink : styles.ink4, styles.addr]} numberOfLines={2}>
            {address || 'Paste a Solana address'}
          </Text>
          <Tap
            feedback="button"
            haptic="light"
            role="button"
            onPress={paste}
            style={[styles.pasteBtn, !address && styles.pasteDark]}
            pressedStyle={address ? styles.pastePressed : styles.darkPressed}>
            <Text style={[type.smallStrong, address ? styles.ink : styles.white]}>{address ? 'Clear' : 'Paste'}</Text>
          </Tap>
        </View>
        {note ? <Text style={[type.small, styles.ink3]}>{note}</Text> : null}
        {/* Android's TextInput ignores horizontal padding: pad a wrapping View. */}
        <View style={styles.nameWrap}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Name (optional)"
            placeholderTextColor={colors.ink4}
            maxLength={30}
            aria-label="Name (optional)"
            style={[type.body, styles.ink, styles.nameInput]}
          />
        </View>
      </View>
      <View style={[styles.bottom, { paddingBottom }]}>
        <Button label="Save" disabled={!ok} status={busy ? 'busy' : 'idle'} busyLabel="Saving" onPress={save} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  ink4: { color: colors.ink4 },
  white: { color: colors.white },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.screenX, gap: 18 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    minHeight: 64,
    borderRadius: radii.field,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  addr: { flex: 1 },
  pasteBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pasteDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  pastePressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  darkPressed: { backgroundColor: colors.pressed },
  nameWrap: { borderRadius: radii.field, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2, paddingHorizontal: 14 },
  nameInput: { height: 56 },
  bottom: { paddingTop: 14, paddingHorizontal: spacing.screenX, backgroundColor: colors.paper },
});
