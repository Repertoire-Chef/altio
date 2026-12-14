import { SeekerConnect, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AddFailError, prepareDeposit, type AddFailReason } from '@/api/deposits';
import { useApi } from '@/api/client';
import { configureSeeker } from '@/auth/seeker';
import { Button } from '@/components/Button';
import { FrostButton } from '@/components/FrostButton';
import { Keypad, useAmountInput } from '@/components/Keypad';
import { Tap } from '@/components/Tap';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { fromBase64, toBase58 } from '@/lib/address';
import { haptic } from '@/lib/haptics';
import { colors, radii, spacing, type } from '@/theme';

const MIN_ADD = 1;
const QUICK = [10, 25, 50] as const;

/** Add money from the Seeker wallet. design/screens/Add-Seeker.dc.html */
export default function AddSeeker() {
  const amount = useAmountInput();
  const request = useApi();
  const [busy, setBusy] = useState(false);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const n = amount.value;
  const ok = n >= MIN_ADD;

  const fail = (reason: AddFailReason) =>
    router.push({ pathname: '/add-seeker-result', params: { amount: String(n), reason } });

  const confirm = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await configureSeeker();
      const auth = await SeekerConnect.connect();
      const from = auth.accounts[0]?.address;
      if (!from) return fail('unknown');
      // Checked on our server first, so a transfer that can't work never opens the wallet.
      const { transaction } = await prepareDeposit(request, { from, amount: n.toFixed(2) });
      const [signature] = await SeekerConnect.signAndSendTransactions([fromBase64(transaction)]);
      router.push({ pathname: '/add-seeker-result', params: { amount: String(n), signature: toBase58(signature) } });
    } catch (e) {
      if (e instanceof AddFailError) return fail(e.reason);
      if (e instanceof SeekerConnectError) {
        // Declined in the wallet: nothing happened, stay here (no message, DESIGN.md §6.12).
        if (e.code === 'cancelled' || e.code === 'request-declined' || e.code === 'authorization-declined') return;
        // The wallet closed or couldn't send: it may or may not have gone through, so don't suggest a blind retry.
        return fail(e.code === 'session-closed' ? 'unknown' : 'busy');
      }
      if (__DEV__) console.warn('Seeker add money failed', e);
      haptic.warning();
      fail('unknown');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <View style={styles.header}>
          <FrostButton icon="chevronLeft" label="Back" iconSize={18} strokeWidth={2} onPress={() => router.back()} />
          <View style={styles.chip}>
            <View style={styles.chipMark}>
              <Image source={require('@/assets/images/logos/solana-mark.png')} style={styles.mark} contentFit="contain" />
            </View>
            <Text style={[type.fieldLabel, styles.ink]}>From Seeker</Text>
          </View>
          <View style={styles.spacer} />
        </View>
        <View style={styles.amountBlock}>
          <Text style={[type.body, styles.ink3]}>Amount to add</Text>
          <Text style={[type.amount, styles.ink]} adjustsFontSizeToFit numberOfLines={1} aria-live="polite">
            ${amount.text}
          </Text>
          <Text style={[type.small, styles.ink3]}>{n < MIN_ADD ? `Add at least $${MIN_ADD}` : ' '}</Text>
        </View>
        <View style={styles.pillRow}>
          {QUICK.map((q) => (
            <Tap
              key={q}
              feedback="chip"
              haptic="light"
              role="button"
              disabled={busy}
              onPress={() => amount.setText(String(q))}
              style={[styles.pill, n === q && styles.pillOn]}
              pressedStyle={styles.pillPressed}>
              <Text style={[type.bodyStrong, styles.ink]}>${q}</Text>
            </Tap>
          ))}
        </View>
        <View style={styles.flex} />
        <Keypad onKey={amount.press} />
      </View>
      <View style={[styles.bottom, { paddingBottom }]}>
        <Button label="Confirm" status={busy ? 'busy' : 'idle'} busyLabel="Opening your wallet" disabled={!ok} onPress={confirm} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  flex: { flex: 1 },
  spacer: { width: 44 },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.screenX, paddingBottom: 100 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  chipMark: { width: 28, height: 28, borderRadius: radii.pill, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 14, height: 14 },
  amountBlock: { alignItems: 'center', gap: 6, paddingTop: 56 },
  pillRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingTop: 22 },
  pill: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { borderColor: colors.ink },
  pillPressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 14, paddingHorizontal: spacing.screenX, backgroundColor: colors.paper },
});
