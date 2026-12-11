import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { pct, usd, usdCompact, usdSigned } from '@/lib/format';
import { ESTIMATE_PERIODS, ESTIMATE_STEPS, estimate, type EstimateMode, type EstimatePeriod } from '@/lib/sip';

import { colors, radii, type } from '@/theme';
import { Tap } from '@/components/Tap';

import { Segmented } from './parts';
import { estimateNote, rateOf, type Strategy } from './strategies';

const BAR_AREA = 96;

/**
 * "Estimate earnings" card on strategy pages before investing. Uses the past year's return for tokens and
 * today's APY otherwise; a negative past year shows as a loss. Hidden until the rate is known.
 */
export function EstimateCard({ fund }: { fund: Strategy }) {
  const [mode, setMode] = useState<EstimateMode>('sip');
  const [idx, setIdx] = useState(2);
  const [period, setPeriod] = useState<EstimatePeriod>('1y');
  const steps = ESTIMATE_STEPS[mode];
  const amount = steps[idx];
  const per = ESTIMATE_PERIODS.find((p) => p.key === period) ?? ESTIMATE_PERIODS[2];
  const rate = rateOf(fund);
  const e = estimate(mode, amount, per.weeks, rate ?? 0);
  const pickMode = (m: EstimateMode) => {
    setMode(m);
    setIdx(2);
  };

  if (rate === null) return null;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text role="heading" style={[type.itemTitle, styles.ink]}>
          Estimate earnings
        </Text>
        <View style={styles.stepper}>
          <StepButton icon="minus" label="Less" disabled={idx === 0} onPress={() => setIdx(Math.max(0, idx - 1))} />
          <Text style={[type.bodyStrong, styles.ink, styles.amount]} aria-live="polite">
            {usdCompact(amount)} {mode === 'sip' ? 'a week' : 'once'}
          </Text>
          <StepButton
            icon="plus"
            label="More"
            disabled={idx === steps.length - 1}
            onPress={() => setIdx(Math.min(steps.length - 1, idx + 1))}
          />
        </View>
      </View>

      <View style={styles.body}>
        <Segmented
          label="How you invest"
          value={mode}
          onChange={pickMode}
          options={[
            { key: 'sip', label: 'Every week' },
            { key: 'once', label: 'Once' },
          ]}
        />
        <View style={styles.result}>
          <Text style={[type.small, { color: colors.ink3 }]}>Projected value · {per.inWords}</Text>
          <Text style={[type.estimate, styles.ink]}>{usd(e.total)}</Text>
          <Text style={[type.small, { color: colors.ink2 }]}>
            You put in <Text style={styles.strong}>{usd(e.invested)}</Text> · earnings{' '}
            <Text style={styles.strong}>{usdSigned(e.earnings)}</Text>
          </Text>
        </View>
        <View style={styles.chartBlock}>
          <View style={styles.bars} aria-hidden>
            {e.bars.map((b, i) => {
              const hInv = Math.max(2, BAR_AREA * b.invested);
              const hEarn = Math.max(1.5, BAR_AREA * Math.max(0, b.earnings));
              return (
                <View key={i} style={styles.barCol}>
                  <View style={[styles.earn, { height: hEarn }]} />
                  <View style={[styles.inv, { height: hInv }, hEarn < 2 && styles.invTop]} />
                </View>
              );
            })}
          </View>
          <View style={styles.axis}>
            <Text style={[type.axis, { color: colors.ink3 }]}>Today</Text>
            <Text style={[type.axis, { color: colors.ink3 }]}>{per.end}</Text>
          </View>
          <View style={styles.legend}>
            <Legend color={colors.barInvested} label="Your money" />
            <Legend color={colors.ink} label="Earnings" />
          </View>
        </View>
      </View>

      <View style={styles.periods}>
        <Segmented
          label="Period"
          value={period}
          onChange={setPeriod}
          height={44}
          track="transparent"
          options={ESTIMATE_PERIODS.map((p) => ({ key: p.key, label: p.key }))}
        />
      </View>
      <Text style={[type.axis, styles.disclaimer]}>{estimateNote(fund, pct(rate, 1))}</Text>
    </View>
  );
}

function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'plus' | 'minus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Tap feedback="icon"
      role="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[styles.stepBtn]} pressedStyle={styles.stepPressed}>
      <Icon name={icon} size={16} strokeWidth={2} color={disabled ? colors.ink5 : colors.ink} />
    </Tap>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={[type.axis, { color: colors.ink2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  strong: { fontFamily: type.bodyStrong.fontFamily, color: colors.ink },
  card: { backgroundColor: colors.card, borderRadius: radii.card, overflow: 'hidden' },
  head: {
    paddingVertical: 12,
    paddingRight: 12,
    paddingLeft: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: { minWidth: 92, textAlign: 'center' },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Strong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPressed: { backgroundColor: colors.iconPressed },
  body: { padding: 16, gap: 14 },
  result: { gap: 4 },
  chartBlock: { gap: 6 },
  bars: { height: 100, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  earn: { backgroundColor: colors.ink, borderTopLeftRadius: radii.bar, borderTopRightRadius: radii.bar },
  inv: { backgroundColor: colors.barInvested },
  invTop: { borderTopLeftRadius: radii.bar, borderTopRightRadius: radii.bar },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: radii.swatch },
  periods: { padding: 4, borderTopWidth: 1, borderTopColor: colors.line },
  disclaimer: { paddingHorizontal: 16, paddingBottom: 16, lineHeight: 16, color: colors.ink3 },
});
