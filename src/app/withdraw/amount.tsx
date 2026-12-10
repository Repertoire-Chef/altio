import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FlowHeader } from '@/components/FlowHeader';
import { Icon } from '@/components/icons/Icon';
import { Keypad, useAmountInput } from '@/components/Keypad';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { isSolanaAddress, shortAddress } from '@/lib/address';
import { useBalance } from '@/api/queries';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { haptic } from '@/lib/haptics';
import { usd, usdc } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

const MIN_WITHDRAW = 1;

/** Withdraw, step 1 — design/screens/Withdraw-Amount.dc.html (+ -Pasted). */
export default function WithdrawAmount() {
  const amount = useAmountInput('100');
  const [to, setTo] = useState<string | null>(null);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const balance = useBalance();
  useRefreshOnFocus(balance.refetch);
  // Until the balance loads, nothing can be withdrawn. The server checks the chain again before sending.
  const cash = balance.data ? Number(balance.data.cash.usd) : 0;
  const n = amount.value;
  const over = n > cash;
  const ok = n >= MIN_WITHDRAW && !over && to !== null;
  const hint = over
    ? `You have ${usd(cash)} in cash`
    : n < MIN_WITHDRAW
      ? `Withdraw at least $${MIN_WITHDRAW}`
      : `You’ll receive ${usdc(n)}`;

  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (isSolanaAddress(text)) setTo(text);
    else haptic.warning();
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <FlowHeader step={1} />
        <View style={styles.amountBlock}>
          <Text style={[type.body, styles.ink3]}>Amount to withdraw</Text>
          <Text style={[type.amount, styles.ink]} adjustsFontSizeToFit numberOfLines={1} aria-live="polite">
            ${amount.text}
          </Text>
          <Text style={[type.small, styles.ink3]}>{hint}</Text>
        </View>
        <View style={styles.pillRow}>
          <Tap feedback="button" haptic="light"
            role="button"
            onPress={() => amount.setText(String(cash))}
            style={[styles.pill]} pressedStyle={styles.pillPressed}>
            <Text style={[type.bodyStrong, styles.ink]}>Use max · {usd(cash)}</Text>
          </Tap>
        </View>
        <View style={styles.flex} />
        <View style={styles.dest}>
          <View style={styles.walletIcon}>
            <Icon name="walletOut" />
          </View>
          <View style={styles.destText}>
            <Text style={[type.bodyStrong, styles.ink]}>{to ? `To ${shortAddress(to)}` : 'Send to'}</Text>
            <Text style={[to ? type.numeral : type.sub, styles.ink3]}>
              {to ? 'Solana address · USDC' : 'Paste a Solana address'}
            </Text>
          </View>
          {to ? (
            <Tap feedback="button" haptic="light" role="button" onPress={() => setTo(null)} style={[styles.small]} pressedStyle={styles.pillPressed}>
              <Text style={[type.smallStrong, styles.semibold, styles.ink]}>Change</Text>
            </Tap>
          ) : (
            <Tap feedback="button" haptic="light" role="button" onPress={paste} style={[styles.small, styles.smallDark]} pressedStyle={styles.darkPressed}>
              <Text style={[type.smallStrong, styles.semibold, styles.white]}>Paste</Text>
            </Tap>
          )}
        </View>
        <Keypad onKey={amount.press} />
      </View>

      <View style={[styles.bottom, { paddingBottom }]}>
        <Button
          label="Continue"
          disabled={!ok}
          onPress={() => to && router.push({ pathname: '/withdraw/review', params: { amount: String(n), to } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  white: { color: colors.white },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.screenX, paddingBottom: 100 },
  amountBlock: { alignItems: 'center', gap: 6, paddingTop: 56 },
  pillRow: { alignItems: 'center', paddingTop: 22 },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillPressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  dest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line2,
  },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destText: { flex: 1, minWidth: 0, gap: 2 },
  small: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  darkPressed: { backgroundColor: colors.pressed },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: spacing.screenX,
    backgroundColor: colors.paper,
  },
});
