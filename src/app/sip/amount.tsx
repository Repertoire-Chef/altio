import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { Keypad, useAmountInput } from '@/components/Keypad';
import { FlowHeader } from '@/components/FlowHeader';
import { ScheduleSheet } from '@/features/sip/ScheduleSheet';
import { MAX_ONCE, onceProjection, scheduleFromParams, type SipParams } from '@/features/sip/params';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { usd, usdWhole } from '@/lib/format';
import { MIN_SIP, scheduleChoice, yearProjection } from '@/lib/sip';
import { useCash } from '@/api/queries';
import { rateOf, useStrategy } from '@/features/funds/strategies';
import type { Schedule } from '@/api/plans';
import { colors, radii, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

/**
 * Start a SIP, step 1 — design/screens/SIP-Amount.dc.html (+ -WeeklySheet, -Monthly).
 * With `once=1` it is Invest once: the same screen without the schedule.
 */
export default function SipAmount() {
  const cash = useCash();
  const params = useLocalSearchParams<Partial<SipParams>>();
  const { fund: fundId = '', once: onceParam, edit } = params;
  const once = onceParam === '1';
  const fund = useStrategy(fundId);
  // Manage → Change: start from the plan as it is.
  const amount = useAmountInput(edit && params.amount ? String(Number(params.amount)) : '0');
  const [schedule, setSchedule] = useState<Schedule>(edit ? scheduleFromParams(params) : { every: 'week', weekday: 1 });
  const [sheet, setSheet] = useState(false);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const rate = (fund && rateOf(fund)) ?? 0;
  const overCash = once && cash != null && amount.value > cash;
  const overMax = once && amount.value > MAX_ONCE;
  const ok = amount.value >= MIN_SIP && !overCash && !overMax;
  const projection = once ? onceProjection(amount.value, rate) : yearProjection(amount.value, schedule, rate);
  const hint = overCash
    ? `You have ${usd(cash ?? 0)} available`
    : overMax
      ? `Invest up to ${usdWhole(MAX_ONCE)} at a time`
      : ok
        ? `≈ ${usdWhole(projection)} in 1 year at today’s rate`
        : once
          ? `Invest at least $${MIN_SIP}`
          : `SIPs start at $${MIN_SIP}`;

  const next = () =>
    fund &&
    router.push({
      pathname: '/sip/review',
      params: {
        fund: fund.id,
        amount: String(amount.value),
        ...(once ? { once: '1' } : {}),
        ...(edit ? { edit } : {}),
        every: schedule.every,
        day: String(schedule.every === 'week' ? schedule.weekday : schedule.day),
      },
    });

  // Strategies come from the server; they are cached by the time this opens from a strategy page.
  if (!fund) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <FlowHeader fund={fund} step={1} />
        <View style={styles.amountBlock}>
          <Text style={[type.body, styles.ink3]}>Investment amount</Text>
          <Text style={[type.amount, styles.ink]} adjustsFontSizeToFit numberOfLines={1} aria-live="polite">
            ${amount.text}
          </Text>
          <Text style={[type.small, styles.ink3]}>{hint}</Text>
        </View>
        {once ? null : <View style={styles.pillRow}>
          <Tap feedback="button" haptic="light"
            role="button"
            aria-haspopup="dialog"
            onPress={() => setSheet(true)}
            style={[styles.pill]} pressedStyle={styles.pillPressed}>
            <Icon name="calendar" size={18} />
            <Text style={[type.bodyStrong, styles.ink]}>{scheduleChoice(schedule)}</Text>
            <Icon name="chevronDown" size={16} strokeWidth={2} />
          </Tap>
        </View>}
        <View style={styles.flex} />
        <View style={styles.balance}>
          <View style={styles.walletIcon}>
            <Icon name="wallet" />
          </View>
          <View style={styles.balanceText}>
            <Text style={[type.bodyStrong, styles.ink]}>[Brand] balance</Text>
            <Text style={[type.sub, styles.ink3]}>{usd(cash ?? 0)} available</Text>
          </View>
        </View>
        <Keypad onKey={amount.press} />
      </View>

      <View style={[styles.bottom, { paddingBottom }]}>
        <Button label="Continue" disabled={!ok} onPress={next} />
      </View>

      <ScheduleSheet
        open={sheet}
        value={schedule}
        onClose={() => setSheet(false)}
        onApply={(s) => {
          setSchedule(s);
          setSheet(false);
        }}
      />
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
    gap: 8,
  },
  pillPressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  balance: {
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
  balanceText: { gap: 2 },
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
