import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useAddMoneyHref } from '@/auth/seeker';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { useApi } from '@/api/client';
import { useHolding } from '@/api/holdings';
import { planAction, planToday, useSip, type Sip, type SipPayment } from '@/api/plans';
import { useCash } from '@/api/queries';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { Monogram } from '@/components/Monogram';
import { Tap } from '@/components/Tap';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { useStrategy } from '@/features/funds/strategies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { haptic } from '@/lib/haptics';
import { dayMonth, dayMonthShort, dowLong, usd, usdShort } from '@/lib/format';
import { MISS_REASON } from '@/lib/sip';
import { markPushReasked, shouldReaskPush, turnOnPush } from '@/notifications/push';
import { colors, radii, sizes, spacing, type } from '@/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOT = 20;
const DOT_GAP = 8;

/**
 * Manage Auto invest — design/screens/Manage-B.dc.html (+ -Paused, -Missed, -Lowcash), DESIGN.md §6.9.
 * Opened from the plan row on the fund page. Pause and Stop ask once; Resume is instant; Change opens the SIP flow.
 */
export default function ManageScreen() {
  const addMoneyHref = useAddMoneyHref();
  const { fund: fundId } = useLocalSearchParams<{ fund: string }>();
  const fund = useStrategy(fundId);
  const sip = useSip(fundId);
  const holding = useHolding(fundId);
  const cash = useCash();
  const request = useApi();
  const queryClient = useQueryClient();
  const [sheet, setSheet] = useState<'' | 'pause' | 'stop'>('');
  const [busy, setBusy] = useState(false);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  // §6.11: after a missed payment, ask once more for alerts if the user said no on the "all set" screen. Showing it
  // uses the one re-ask; it stays up for this visit.
  const hasMissed = !!sip?.payments.some((p) => p.status === 'missed');
  const [reask, setReask] = useState(false);
  useEffect(() => {
    if (!hasMissed) return;
    let live = true;
    shouldReaskPush()
      .then((yes) => {
        if (!live || !yes) return;
        setReask(true);
        markPushReasked().catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [hasMissed]);
  const pushTurnOn = () => {
    turnOnPush(request)
      .then((on) => on && setReask(false))
      .catch(() => undefined);
  };

  const run = async (action: 'pause' | 'resume' | 'stop') => {
    if (!sip || busy) return;
    setBusy(true);
    try {
      await planAction(request, sip.id, action);
      haptic.success();
      await queryClient.invalidateQueries({ queryKey: ['plans'] });
      for (const key of ['history', 'activity']) queryClient.invalidateQueries({ queryKey: [key] });
      setSheet('');
      if (action === 'stop') router.back();
    } catch (e) {
      haptic.warning();
      if (__DEV__) console.warn('[api] plan', action, 'failed', e instanceof Error ? e.message : e);
    } finally {
      setBusy(false);
    }
  };

  if (!fund || !sip) return <View style={styles.screen} />;
  const paused = sip.status === 'paused';
  const past = sip.payments.filter((p) => p.status !== 'paused');
  const last = past[past.length - 1];
  const alert = paused
    ? null
    : last?.status === 'missed'
      ? 'Last payment missed'
      : cash != null && cash < sip.amount
        ? `Low cash for ${dowLong(sip.next.getDay())}`
        : null;
  const recent = past.slice(-3).reverse();

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Tap
            feedback="icon"
            role="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            hitSlop={6}
            style={styles.back}
            pressedStyle={styles.backPressed}>
            <Icon name="back" size={18} strokeWidth={2} />
          </Tap>
          <View style={styles.chip}>
            <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} size={28} />
            <Text style={[type.fieldLabel, styles.ink, styles.semibold]}>{fund.name}</Text>
          </View>
          <View style={styles.spacer} />
        </View>

        <StatusCard sip={sip} busy={busy} onPause={() => setSheet('pause')} onResume={() => run('resume')} />

        {alert ? (
          <Tap feedback="card" role="link" onPress={() => router.push(addMoneyHref)} style={styles.alert}>
            <Text style={[type.rowTitle14, styles.ink, styles.flex]}>{alert}</Text>
            <View style={styles.alertLink}>
              <Text style={[type.bodyStrong, styles.ink]}>Add money</Text>
              <Icon name="chevronRight" size={16} strokeWidth={2} />
            </View>
          </Tap>
        ) : null}

        {reask ? (
          // PLACEHOLDER: the spec describes this banner (§6.11) but has no screen for it yet; reuses the alert row.
          <Tap feedback="card" role="button" onPress={pushTurnOn} style={styles.alert}>
            <Icon name="bell" size={18} />
            <Text style={[type.rowTitle14, styles.ink, styles.flex]}>Get payment alerts?</Text>
            <View style={styles.alertLink}>
              <Text style={[type.bodyStrong, styles.ink]}>Turn on</Text>
              <Icon name="chevronRight" size={16} strokeWidth={2} />
            </View>
          </Tap>
        ) : null}

        <PaymentsCard sip={sip} />

        {recent.length ? (
          <View style={styles.section}>
            <View style={styles.between}>
              <Text role="heading" style={[type.heading, styles.ink]}>
                Recent activity
              </Text>
              <Tap feedback="none" role="link" onPress={() => router.push('/activity')} hitSlop={8}>
                <Text style={[type.smallStrong, styles.ink]}>See all</Text>
              </Tap>
            </View>
            <View style={[styles.card, styles.listCard]}>
              {recent.map((p, i) => (
                <ActivityRow key={p.date.toISOString()} p={p} first={i === 0} />
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom }]} pointerEvents="box-none">
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.paper} stopOpacity={0} />
              <Stop offset="0.4" stopColor={colors.paper} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#fade)" />
        </Svg>
        <Tap
          feedback="button"
          role="button"
          onPress={() => setSheet('stop')}
          style={styles.stop}
          pressedStyle={styles.stopPressed}>
          <Text style={[type.buttonSm, styles.stopText]}>Stop Auto invest</Text>
        </Tap>
      </View>

      <BottomSheet open={sheet === 'pause'} onClose={() => setSheet('')} label="Pause Auto invest" variant="confirm">
        <View style={styles.sheetText}>
          <Text role="heading" style={[type.confirmTitle, styles.ink]}>
            Pause Auto invest?
          </Text>
          <Text style={[type.lead, styles.muted]}>Resume anytime.</Text>
        </View>
        <View style={styles.sheetButtons}>
          <Button label="Pause" status={busy ? 'busy' : 'idle'} busyLabel="Pause" onPress={() => run('pause')} />
          <Button label="Cancel" variant="outline" onPress={() => setSheet('')} />
        </View>
      </BottomSheet>

      <BottomSheet open={sheet === 'stop'} onClose={() => setSheet('')} label="Stop Auto invest" variant="confirm">
        <View style={styles.sheetText}>
          <Text role="heading" style={[type.confirmTitle, styles.ink]}>
            Stop Auto invest?
          </Text>
          <Text style={[type.lead, styles.muted]}>Your {usd(holding?.value ?? 0)} stays invested.</Text>
        </View>
        <View style={styles.sheetButtons}>
          <Button label="Stop" status={busy ? 'busy' : 'idle'} busyLabel="Stop" onPress={() => run('stop')} style={styles.stopConfirm} />
          <Button label="Keep it" variant="outline" onPress={() => setSheet('')} />
        </View>
      </BottomSheet>
    </View>
  );
}

/** Sky gradient while on, grey while paused: what, how much, when, and Pause/Resume + Change. */
function StatusCard({ sip, busy, onPause, onResume }: { sip: Sip; busy: boolean; onPause: () => void; onResume: () => void }) {
  const paused = sip.status === 'paused';
  const next = paused
    ? `Paused since ${dayMonthShort(sip.pausedOn ?? planToday())}`
    : `Next: ${dayMonth(sip.next)}`;
  const change = () =>
    router.push({
      pathname: '/sip/amount',
      params: {
        fund: sip.fundId,
        edit: sip.id,
        amount: String(sip.amount),
        every: sip.schedule.every,
        day: String(sip.schedule.every === 'week' ? sip.schedule.weekday : sip.schedule.day),
      },
    });
  return (
    <View style={[styles.status, paused && styles.statusPaused]}>
      {paused ? null : (
        <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
          <Defs>
            <LinearGradient id="sky" x1="0.2" y1="0" x2="0.8" y2="1">
              <Stop offset="0" stopColor={colors.manageSkyTop} />
              <Stop offset="0.6" stopColor={colors.manageSkyMid} />
              <Stop offset="1" stopColor={colors.white} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#sky)" />
        </Svg>
      )}
      <Text style={[type.bodyStrong, styles.ink]}>{paused ? 'Auto invest is paused' : 'Auto invest is on'}</Text>
      <Text style={[type.manageAmount, styles.ink]}>
        {usdShort(sip.amount)}
        <Text style={[type.manageUnit, styles.muted]}>{sip.schedule.every === 'week' ? ' / week' : ' / month'}</Text>
      </Text>
      <Text style={[type.body, styles.ink2]}>{next}</Text>
      <View style={styles.statusButtons}>
        <Button
          label={paused ? 'Resume' : 'Pause'}
          variant={paused ? 'primary' : 'outline'}
          status={paused && busy ? 'busy' : 'idle'}
          busyLabel="Resume"
          style={styles.flex}
          onPress={paused ? onResume : onPause}
          leading={<Icon name={paused ? 'play' : 'pause'} size={18} strokeWidth={2} color={paused ? colors.white : colors.ink} />}
        />
        <Button
          label="Change"
          variant="outline"
          style={styles.flex}
          onPress={change}
          leading={<Icon name="edit" size={18} strokeWidth={2} />}
        />
      </View>
    </View>
  );
}

type Dot = { key: string; kind: 'paid' | 'missed' | 'next' | 'paused'; date: Date };

/** The last 10 payment days plus the next one (or a paused dash), with month labels under them. */
function PaymentsCard({ sip }: { sip: Sip }) {
  const past = sip.payments.filter((p) => p.status !== 'paused').slice(-10);
  const dots: Dot[] = past.map((p) => ({ key: p.date.toISOString(), kind: p.status as 'paid' | 'missed', date: p.date }));
  if (sip.status === 'paused') dots.push({ key: 'paused', kind: 'paused', date: sip.pausedOn ?? planToday() });
  else dots.push({ key: 'next', kind: 'next', date: sip.next });
  const months: { name: string; left: number }[] = [];
  dots.forEach((d, i) => {
    if (months[months.length - 1]?.name !== MONTHS[d.date.getMonth()]) months.push({ name: MONTHS[d.date.getMonth()]!, left: i * (DOT + DOT_GAP) });
  });
  const paid = past.filter((p) => p.status === 'paid').length;
  const missed = past.filter((p) => p.status === 'missed').length;
  const word = { paid: 'Paid', missed: 'Missed', next: 'Coming up', paused: 'Paused' };

  return (
    <View style={[styles.card, styles.payments]}>
      <View style={styles.betweenBase}>
        <Text style={[type.itemTitle, styles.ink]}>Payments</Text>
        <Text style={[type.small, styles.ink3]}>Last 10</Text>
      </View>
      <View style={styles.dotsBlock}>
        <View style={styles.dots} role="list" aria-label="Last 10 payments">
          {dots.map((d) => (
            <View key={d.key} role="listitem" aria-label={`${dayMonth(d.date)} · ${word[d.kind]}`} style={[styles.dot, styles[d.kind]]}>
              {d.kind === 'paused' ? <View style={styles.dash} /> : null}
            </View>
          ))}
        </View>
        <View style={styles.months} aria-hidden>
          {months.map((m) => (
            <Text key={`${m.name}-${m.left}`} style={[type.axis, styles.ink3, styles.month, { left: m.left }]}>
              {m.name}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.paid]} />
          <Text style={[type.sub, styles.ink2]}>{paid} paid</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.missed, styles.legendMissed]} />
          <Text style={[type.sub, styles.ink2]}>{missed} missed</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, styles.next]} />
          <Text style={[type.sub, styles.ink2]}>Next</Text>
        </View>
      </View>
    </View>
  );
}

/** "Paid" / "Missed" with the date (and why it was missed); a missed amount is struck through. */
function ActivityRow({ p, first }: { p: SipPayment; first: boolean }) {
  const missed = p.status === 'missed';
  return (
    <View style={[styles.row, !first && styles.rowLine]}>
      <View style={styles.rowText}>
        <Text style={[type.rowTitle14, styles.ink]}>{missed ? 'Missed' : 'Paid'}</Text>
        <Text style={[type.sub, { color: missed ? colors.down : colors.ink3 }]}>
          {dayMonth(p.date)}
          {missed ? ` · ${MISS_REASON[p.reason ?? 'failed']}` : ''}
        </Text>
      </View>
      <Text style={[type.metric, missed ? styles.struck : styles.ink]}>{usd(p.amount)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink2: { color: colors.ink2 },
  ink3: { color: colors.ink3 },
  muted: { color: colors.bodyMuted },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, paddingBottom: 120, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Strong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { width: sizes.iconButton },
  backPressed: { backgroundColor: colors.iconPressed },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  status: { borderRadius: 26, paddingTop: 22, paddingHorizontal: 20, paddingBottom: 20, gap: 8, overflow: 'hidden', backgroundColor: colors.manageSkyMid },
  statusPaused: { backgroundColor: colors.segBg },
  statusButtons: { flexDirection: 'row', gap: 10, paddingTop: 10 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.alertSoft },
  alertLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  card: { backgroundColor: colors.card, borderRadius: radii.card },
  payments: { padding: 18, gap: 14 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  betweenBase: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  dotsBlock: { gap: 6 },
  dots: { flexDirection: 'row', gap: DOT_GAP, height: 24, alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  paid: { backgroundColor: colors.chartFill },
  missed: { backgroundColor: colors.white, borderWidth: 2.5, borderColor: colors.riskMidHigh },
  next: { borderWidth: 1.5, borderColor: colors.ink5, borderStyle: 'dashed' },
  paused: { alignItems: 'center', justifyContent: 'center' },
  dash: { width: DOT - 8, height: 2, borderRadius: 1, backgroundColor: colors.outline },
  months: { height: 14 },
  month: { position: 'absolute', top: 0 },
  legend: { flexDirection: 'row', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendMissed: { borderWidth: 2 },
  section: { gap: 10 },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
  rowText: { flex: 1, gap: 2 },
  struck: { color: colors.ink4, textDecorationLine: 'line-through' },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 28, paddingHorizontal: spacing.screenX },
  stop: {
    height: 52,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.stopBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopPressed: { backgroundColor: colors.alertSoft },
  stopText: { color: colors.down },
  stopConfirm: { backgroundColor: colors.down },
  sheetText: { gap: 6 },
  sheetButtons: { gap: 10 },
});
