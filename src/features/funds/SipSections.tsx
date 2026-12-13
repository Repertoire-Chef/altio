import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Icon } from '@/components/icons/Icon';
import { dayMonth, usd, usdShort } from '@/lib/format';
import { CHART_RANGES, historyLine, nextLine, sampleValueSeries, scheduleText, type ChartRange, type PaymentRow, type SeriesInput } from '@/lib/sip';
import type { Holding } from '@/api/holdings';
import { planToday, type Sip } from '@/api/plans';
import { colors, radii, sizes, type } from '@/theme';
import { Tap } from '@/components/Tap';

/**
 * "YOUR SIP" card: status, value, schedule, history. Also shown for a fund held without a SIP (bought with Invest
 * once): then it's "YOUR FUND" and the schedule row offers to start one. That state isn't designed yet; its copy
 * ("YOUR FUND", "No SIP yet", "Invest a set amount every week or month") is a placeholder.
 */
export function YourSipCard({ sip, holding, onStartSip }: { sip?: Sip; holding?: Holding; onStartSip: () => void }) {
  const value = holding?.value ?? 0;
  const putIn = holding?.putIn ?? 0;
  const earned = value - putIn;
  const pct = (putIn ? (earned / putIn) * 100 : 0).toFixed(1);
  const paused = sip?.status === 'paused';
  return (
    <View style={[styles.card, styles.sipCard]}>
      <View style={styles.between}>
        <Text style={[type.label, { color: colors.ink2 }]}>{sip ? 'YOUR SIP' : 'YOUR FUND'}</Text>
        {sip ? (
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: paused ? colors.ink4 : colors.up }]} />
            <Text style={[type.badge, styles.ink, { fontSize: 12 }]}>{paused ? 'Paused' : 'Active'}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.valueBlock}>
        <Text style={[type.small, styles.ink3]}>Current value</Text>
        <Text style={[type.sipValue, styles.ink]}>{usd(value)}</Text>
        <Text style={[type.body, { color: colors.ink2 }]}>
          You put in <Text style={styles.strong}>{usdShort(putIn)}</Text> ·{' '}
          <Text style={styles.strong}>
            {earned < 0 ? '−' : '+'}
            {usd(Math.abs(earned))} ({pct.replace('-', '')}%)
          </Text>
        </Text>
      </View>
      {sip ? (
        <>
          <View style={styles.schedule}>
            <View style={styles.calIcon}>
              <Icon name="calendar" />
            </View>
            <View style={styles.flex2}>
              <Text style={[type.itemTitle, styles.ink]}>{scheduleText(sip.amount, sip.schedule)}</Text>
              <Text style={[type.sub, { color: colors.bodyMuted }]}>{paused ? 'Paused' : nextLine(sip, planToday())}</Text>
            </View>
          </View>
          {/* A SIP that was just started has no history yet. */}
          {sip.paid.length + sip.skipped.length > 0 ? <Text style={[type.sub, styles.ink3]}>{historyLine(sip)}</Text> : null}
        </>
      ) : (
        <Tap feedback="row" role="button" accessibilityLabel="Start a SIP" onPress={onStartSip} style={styles.schedule}>
          <View style={styles.calIcon}>
            <Icon name="calendar" />
          </View>
          <View style={styles.flex2}>
            <Text style={[type.itemTitle, styles.ink]}>No SIP yet</Text>
            <Text style={[type.sub, { color: colors.bodyMuted }]}>Invest a set amount every week or month</Text>
          </View>
          <Icon name="chevronRight" size={18} />
        </Tap>
      )}
    </View>
  );
}

const CHART_H = 140;

/** "Your value" line chart (sample data) with range chips. */
export function ValueChart({ sip }: { sip: SeriesInput }) {
  const [range, setRange] = useState<ChartRange>('All');
  const [width, setWidth] = useState(0);
  const pts = sampleValueSeries(sip, planToday(), range);
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const vs = pts.map((p) => p.v);
  const lo = Math.min(...vs);
  const hi = Math.max(...vs);
  const x = (t: number) => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * (width - 5));
  const y = (v: number) => (hi === lo ? CHART_H / 2 : 132 - ((v - lo) / (hi - lo)) * 117);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];

  return (
    <View style={[styles.card, styles.chartCard]}>
      <View style={styles.between}>
        <Text style={[type.fieldLabel, styles.ink, styles.semibold]}>Your value · {range}</Text>
        <Text style={[type.sampleTag, styles.ink3]}>SAMPLE DATA</Text>
      </View>
      <View
        style={{ height: CHART_H }}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessibilityRole="image"
        accessibilityLabel="Sample chart: your value over time">
        {width ? (
          <Svg width={width} height={CHART_H}>
            <Path d={d} fill="none" stroke={colors.ink} strokeWidth={2} strokeLinejoin="round" />
            <Circle cx={x(last.t)} cy={y(last.v)} r={4} fill={colors.ink} />
          </Svg>
        ) : null}
      </View>
      <View role="radiogroup" aria-label="Time range" style={styles.ranges}>
        {CHART_RANGES.map((r) => {
          const on = r === range;
          return (
            <Tap feedback="chip" haptic="selection" key={r} role="radio" aria-checked={on} onPress={() => setRange(r)} style={[styles.chip, on && styles.chipOn]}>
              <Text style={[type.chipLabel, { color: on ? colors.white : colors.ink }]}>{r}</Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

/** RWA loops: how far the token can fall before auto-close. Figures are design placeholders. */
export function RoomCard() {
  return (
    <View style={[styles.card, styles.roomCard]}>
      <View style={styles.between}>
        <Text style={[type.fieldLabel, styles.ink, styles.semibold]}>Room before auto-close</Text>
        <Text style={[type.metric, styles.ink]}>~x%</Text>
      </View>
      <View style={styles.track}>
        <View style={styles.fill} />
        <View style={styles.marker} />
      </View>
      <View style={styles.tiles}>
        {['Total position', 'Borrowed', 'Yours'].map((k) => (
          <View key={k} style={styles.tile}>
            <Text style={[type.statKey, styles.ink3]}>{k}</Text>
            <Text style={[type.tileValue, styles.ink]}>$x,xxx</Text>
          </View>
        ))}
      </View>
      <Text style={[type.small, styles.roomText]}>
        The token can fall about x% before your position is closed automatically. We’ll alert you well before that.
      </Text>
    </View>
  );
}

/** Last four payments (SIP and Invest once); "See all" opens Activity. */
export function PaymentsSection({ payments }: { payments: PaymentRow[] }) {
  const rows = payments.slice(0, 4);
  return (
    <View style={styles.section}>
      <View style={styles.between}>
        <Text role="heading" style={[type.heading, styles.ink]}>
          Payments
        </Text>
        <Tap feedback="none" role="link" onPress={() => router.push('/activity')} hitSlop={8}>
          <Text style={[type.smallStrong, styles.link]}>See all</Text>
        </Tap>
      </View>
      <View style={[styles.card, styles.listCard]}>
        {rows.map((p, i) => (
          <View key={p.key} style={[styles.hrow, i < rows.length - 1 && styles.line]}>
            <View style={styles.flex2}>
              <Text style={[type.rowTitle14, styles.ink]}>{dayMonth(p.date)}</Text>
              <Text style={[type.sub, styles.ink3]}>{p.label}</Text>
            </View>
            <Text style={[type.metric, p.missed ? styles.skipped : styles.ink]}>{usd(p.amount)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  strong: { fontFamily: type.bodyStrong.fontFamily, color: colors.ink },
  flex2: { flex: 1, gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { backgroundColor: colors.card, borderRadius: radii.card },
  sipCard: { padding: 20, gap: 16 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
  },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
  valueBlock: { gap: 6 },
  schedule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radii.schedule,
    backgroundColor: colors.paper,
  },
  calIcon: {
    width: sizes.avatar,
    height: sizes.avatar,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartCard: { padding: 16, gap: 12 },
  ranges: { flexDirection: 'row', gap: 6 },
  chip: {
    height: sizes.chip,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  roomCard: { padding: 18, gap: 12 },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.line },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '64%', borderRadius: radii.pill, backgroundColor: colors.ink },
  marker: { position: 'absolute', left: 0, top: -4, width: 2, height: 16, backgroundColor: colors.alert },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, padding: 10, borderRadius: radii.dateTile, backgroundColor: colors.paper, gap: 4 },
  roomText: { color: colors.bodyMuted, lineHeight: 19 },
  section: { gap: 12 },
  link: { color: colors.ink, textDecorationLine: 'underline' },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
  hrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  skipped: { color: colors.ink4, textDecorationLine: 'line-through' },
});
