import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useHolding } from '@/api/holdings';
import { unitWord, type SellParams } from '@/api/sales';
import { Button } from '@/components/Button';
import { FlowHeader } from '@/components/FlowHeader';
import { Keypad, useAmountInput } from '@/components/Keypad';
import { Tap } from '@/components/Tap';
import { useStrategy } from '@/features/funds/strategies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, radii, spacing, type } from '@/theme';

const MIN_SELL = 1;
const QUICK: { label: string; f: number }[] = [
  { label: '25%', f: 0.25 },
  { label: '50%', f: 0.5 },
  { label: 'All', f: 1 },
];

/** Sell, step 1 — design/screens/Sell-Amount.dc.html. "All" sells the exact holding (nothing left behind). */
export default function SellAmount() {
  const { fund: fundId } = useLocalSearchParams<SellParams>();
  const fund = useStrategy(fundId);
  const holding = useHolding(fundId);
  const amount = useAmountInput();
  const [all, setAll] = useState(false);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const max = holding?.value ?? 0;
  const price = fund?.metrics?.priceUsd ?? null;
  const n = amount.value;
  const isAll = all || (max > 0 && Math.abs(n - max) < 0.005);
  const over = n > max + 0.001;
  const ok = !!holding && n >= MIN_SELL && !over;
  const shares = price ? (isAll ? max : n) / price : null;
  const hint = over
    ? `Max $${max.toFixed(2)}`
    : n < MIN_SELL
      ? `Min $${MIN_SELL}`
      : shares != null
        ? `~${shares.toFixed(4)} ${unitWord(fundId)}`
        : ' ';

  const pick = (f: number) => {
    if (f === 1) {
      amount.setText(max.toFixed(2));
      setAll(true);
    } else {
      amount.setText((Math.floor(max * f * 100) / 100).toFixed(2));
      setAll(false);
    }
  };
  const isActive = (f: number) => (f === 1 ? isAll : !isAll && Math.abs(n - Math.floor(max * f * 100) / 100) < 0.005);

  if (!fund) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <FlowHeader fund={fund} title={`Sell ${fund.name}`} step={1} />
        <View style={styles.amountBlock}>
          <Text style={[type.body, styles.ink3]}>Amount to sell</Text>
          <Text style={[type.amount, styles.ink]} adjustsFontSizeToFit numberOfLines={1} aria-live="polite">
            ${amount.text}
          </Text>
          <Text style={[type.small, styles.ink3]}>{hint}</Text>
        </View>
        <View style={styles.quick}>
          {QUICK.map((q) => {
            const on = isActive(q.f);
            return (
              <Tap
                key={q.label}
                feedback="button"
                haptic="light"
                role="button"
                aria-selected={on}
                disabled={!holding}
                onPress={() => pick(q.f)}
                style={[styles.pill, on && styles.pillOn]}
                pressedStyle={on ? styles.pillOnPressed : styles.pillPressed}>
                <Text style={[type.bodyStrong, { color: on ? colors.white : colors.ink }]}>{q.label}</Text>
              </Tap>
            );
          })}
        </View>
        <View style={styles.flex} />
        <Keypad
          onKey={(k) => {
            // Typing after "All" starts a new amount.
            if (all && k !== 'del') amount.setText('0');
            setAll(false);
            amount.press(k);
          }}
        />
      </View>

      <View style={[styles.bottom, { paddingBottom }]}>
        <Button
          label="Continue"
          disabled={!ok}
          onPress={() =>
            router.push({
              pathname: '/sell/review',
              params: isAll ? { fund: fundId, all: '1' } : { fund: fundId, amount: amount.value.toFixed(2) },
            })
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.screenX, paddingBottom: 100 },
  amountBlock: { alignItems: 'center', gap: 6, paddingTop: 56 },
  quick: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingTop: 22 },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  pillPressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  pillOnPressed: { backgroundColor: colors.pressed },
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
