import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import type { FundHistoryResponse, FundHistoryRow } from '../../../shared/api';
import type { Holding } from '@/api/holdings';
import { parseDay, planToday, type Sip } from '@/api/plans';
import { Icon } from '@/components/icons/Icon';
import { Tap } from '@/components/Tap';
import { MISS_REASON } from '@/lib/sip';
import { dayMonth, dayMonthShort, daysBetween, usd, usdShort } from '@/lib/format';
import { colors, radii, sizes, type } from '@/theme';
import { Segmented } from './parts';

/**
 * The fund page after investing (design/screens/Hold-*.dc.html, DESIGN.md §6.7): the "Your investment" card with
 * the Auto invest row, the "Your value" chart, the activity list, and the loop's room card.
 */

// ---- Your investment -------------------------------------------------------------

const every = (s: Sip) => (s.schedule.every === 'week' ? 'a week' : 'a month');

/** "next tomorrow" / "next today" / "next 1 Jan". */
function nextWords(next: Date, today: Date) {
  const n = daysBetween(today, next);
  return n <= 0 ? 'next today' : n === 1 ? 'next tomorrow' : `next ${dayMonthShort(next)}`;
}

/**
 * "YOUR INVESTMENT": current value, what was put in and the gain, then the plan row: with a plan it opens Manage
 * (DESIGN.md §6.9), without one it starts the SIP flow.
 */
export function InvestmentCard({ sip, holding, onStartSip }: { sip?: Sip; holding?: Holding; onStartSip: () => void }) {
  const value = holding?.value ?? 0;
  const putIn = holding?.putIn ?? 0;
  const gain = value - putIn;
  const sign = gain >= 0 ? '+' : '−';
  const gainColor = gain > 0.004 ? colors.up : gain < -0.004 ? colors.down : colors.ink;
  const pct = putIn ? Math.abs((gain / putIn) * 100).toFixed(1) : '0.0';
  const paused = sip?.status === 'paused';
  const title = !sip ? 'Turn on Auto invest' : paused ? 'Auto invest is paused' : 'Auto invest is on';
  const detail = !sip
    ? 'Every week or every month'
    : paused
      ? `${usdShort(sip.amount)} ${every(sip)}${sip.pausedOn ? ` · paused ${dayMonthShort(sip.pausedOn)}` : ''}`
      : `${usdShort(sip.amount)} ${every(sip)} · ${nextWords(sip.next, planToday())}`;

  return (
    <View style={[styles.card, styles.investCard]}>
      <Text style={[type.label, styles.ink2]}>YOUR INVESTMENT</Text>
      <View style={styles.valueBlock}>
        <Text style={[type.small, styles.ink3]}>Current value</Text>
        <Text style={[type.sipValue, styles.ink]}>{usd(value)}</Text>
        <Text style={[type.body, styles.ink2]}>
          You put in <Text style={styles.strong}>{usdShort(putIn)}</Text> ·{' '}
          <Text style={[styles.strong, { color: gainColor }]}>
            {sign}
            {usd(Math.abs(gain))} ({sign}
            {pct}%)
          </Text>
        </Text>
      </View>
      <Tap
        feedback="row"
        role="button"
        accessibilityLabel={title}
        onPress={sip ? () => router.push({ pathname: '/sip/manage', params: { fund: sip.fundId } }) : onStartSip}
        style={styles.plan}>
        <View style={styles.planIcon}>
          <Icon name={paused ? 'pause' : 'autoInvest'} size={20} strokeWidth={1.8} />
        </View>
        <View style={styles.flex2}>
          <Text style={[type.itemTitle, styles.ink]}>{title}</Text>
          <Text style={[type.sub, { color: colors.bodyMuted }]} numberOfLines={1}>
            {detail}
          </Text>
        </View>
        <Icon name="chevronRight" size={18} strokeWidth={2} />
      </Tap>
    </View>
  );
}

// ---- Your value ------------------------------------------------------------------

type Range = '1M' | '6M' | '1Y' | 'All';
const RANGES: Range[] = ['1M', '6M', '1Y', 'All'];
const RANGE_DAYS: Record<Exclude<Range, 'All'>, number> = { '1M': 30, '6M': 182, '1Y': 365 };
const RANGE_WORD: Record<Exclude<Range, 'All'>, string> = { '1M': 'Last month', '6M': 'Last 6 months', '1Y': 'Last year' };
const CHART_H = 132;
const AXIS_W = 46;
const DAY = 86_400_000;

/** Three y-axis values fitted to the line: steps of 1, 1.5, 2, 2.5, 3, 4, 5, 6 or 8 × 10ⁿ. */
function yScale(lo: number, hi: number) {
  if (hi - lo < hi * 0.02) {
    lo -= hi * 0.01;
    hi += hi * 0.01;
  }
  let step = 1;
  search: for (let n = -3; n <= 7; n++) {
    for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]) {
      const c = m * 10 ** n;
      if (Math.floor(lo / c) * c + 2 * c >= hi) {
        step = c;
        break search;
      }
    }
  }
  const low = Math.floor(lo / step) * step;
  const label = (v: number) =>
    step < 1 ? usd(v) : `$${v.toLocaleString('en-US', { maximumFractionDigits: step < 10 ? 1 : 0 })}`;
  return { low, top: low + 2 * step, labels: [label(low + 2 * step), label(low + step), label(low)] };
}

/** True when the series covers 2+ calendar days (the chart is hidden before that). */
export function hasChartData(series: FundHistoryResponse['series']) {
  return new Set(series.map((p) => new Date(p.at).toDateString())).size >= 2;
}

/**
 * "Your value": one blue line of what the holding was worth, from the first buy. Ranges longer than the history are
 * greyed. Changing range redraws the line left to right (0.7 s) and fades the labels in (0.6 s).
 */
export function ValueChart({ series }: { series: FundHistoryResponse['series'] }) {
  const reduce = useReducedMotion();
  const [range, setRange] = useState<Range>('All');
  const [width, setWidth] = useState(0);
  const all = series.map((p) => ({ t: new Date(p.at).getTime(), v: Number(p.valueUsd) }));
  const first = all[0]!.t;
  const last = all[all.length - 1]!.t;
  const historyDays = (last - first) / DAY;
  const available = (r: Range) => r === 'All' || historyDays >= RANGE_DAYS[r] * 0.9;
  const shown = range === 'All' ? all : all.filter((p) => p.t >= last - RANGE_DAYS[range] * DAY);
  const pts = shown.length > 1 ? shown : all;
  const t0 = pts[0]!.t;
  const t1 = pts[pts.length - 1]!.t;
  const { low, top, labels } = yScale(Math.min(...pts.map((p) => p.v)), Math.max(...pts.map((p) => p.v)));
  const w = Math.max(0, width - AXIS_W);
  const x = (t: number) => (t1 === t0 ? 0 : ((t - t0) / (t1 - t0)) * w);
  const y = (v: number) => 2 + (1 - (v - low) / (top - low)) * 128;
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(' ');
  const area = `${line} L${w.toFixed(1)} 130 L0 130 Z`;
  const end = pts[pts.length - 1]!;
  const rangeWord = range === 'All' ? `Since ${dayMonthShort(new Date(first))}` : RANGE_WORD[range];
  const ticks = [dayMonthShort(new Date(t0)), dayMonthShort(new Date(t0 + (t1 - t0) / 2)), 'Today'];

  // Redraw on range change: reveal the line from the left, fade the labels in.
  const reveal = useSharedValue(reduce ? 1 : 0);
  const fade = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return;
    reveal.set(0);
    fade.set(0);
    reveal.set(withTiming(1, { duration: 700 }));
    fade.set(withTiming(1, { duration: 600 }));
  }, [range, reduce, reveal, fade]);
  const revealStyle = useAnimatedStyle(() => ({ width: reveal.get() * (w + 12) }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  return (
    <View style={[styles.card, styles.chartCard]}>
      <View style={styles.chartHead}>
        <Text style={[type.fieldLabel, styles.ink, styles.semibold]}>Your value</Text>
        <Text style={[type.sub, styles.ink3]}>{rangeWord}</Text>
      </View>
      <View
        style={styles.plot}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        accessibilityRole="image"
        accessibilityLabel={`Your value ${usd(end.v)}, from ${labels[2]} to ${labels[0]}`}>
        <Animated.View style={[styles.yAxis, fadeStyle]}>
          {labels.map((l, i) => (
            <Text key={i} style={[type.axisValue, styles.ink3, styles.yLabel, { top: [2, 66, 130][i]! - 7 }]}>
              {l}
            </Text>
          ))}
        </Animated.View>
        {w > 0 ? (
          <View style={{ width: w, height: CHART_H }}>
            <Svg width={w} height={CHART_H} style={StyleSheet.absoluteFill}>
              <Line x1={0} x2={w} y1={2} y2={2} stroke={colors.line2} strokeWidth={1} strokeDasharray="3 4" />
              <Line x1={0} x2={w} y1={66} y2={66} stroke={colors.line2} strokeWidth={1} strokeDasharray="3 4" />
              <Line x1={0} x2={w} y1={130} y2={130} stroke={colors.outline} strokeWidth={1} />
            </Svg>
            <Animated.View style={[styles.reveal, revealStyle]}>
              <Svg width={w + 12} height={CHART_H}>
                <Defs>
                  <LinearGradient id="valueFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.chartFill} stopOpacity={0.45} />
                    <Stop offset="1" stopColor={colors.chartFill} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={area} fill="url(#valueFill)" />
                <Path d={line} fill="none" stroke={colors.chartLine} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
                <Circle cx={x(end.t)} cy={y(end.v)} r={9} fill={colors.chartHalo} />
                <Circle cx={x(end.t)} cy={y(end.v)} r={4} fill={colors.chartLine} />
              </Svg>
            </Animated.View>
          </View>
        ) : null}
      </View>
      <Animated.View style={[styles.xAxis, fadeStyle]}>
        {ticks.map((t, i) => (
          <Text key={i} style={[type.axis, styles.ink3]}>
            {t}
          </Text>
        ))}
      </Animated.View>
      <Segmented
        label="Time range"
        track={colors.paper}
        options={RANGES.map((r) => ({ key: r, label: r, disabled: !available(r) }))}
        value={range}
        onChange={setRange}
      />
    </View>
  );
}

// ---- Activity ----------------------------------------------------------------------

/** v1.6 "Activity rows (everywhere)": the title is what happened, the sub-line the date (and why, if missed). */
type Row = { key: string; title: string; date: Date; reason?: string; amount?: number; missed?: boolean };

function toRow(r: FundHistoryRow): Row {
  const date = parseDay(r.on);
  const amount = r.amountUsd != null ? Number(r.amountUsd) : undefined;
  switch (r.kind) {
    case 'plan':
      return { key: r.id, title: r.every === 'month' ? 'Monthly plan' : 'Weekly plan', date, amount };
    case 'once':
      return { key: r.id, title: 'One-time', date, amount };
    case 'sold':
      return { key: r.id, title: 'Sold', date, amount };
    case 'missed':
      return { key: r.id, title: 'Missed', date, reason: MISS_REASON[r.reason ?? 'failed'], amount, missed: true };
    case 'paused':
      return { key: r.id, title: 'Plan paused', date };
    case 'resumed':
      return { key: r.id, title: 'Plan resumed', date };
    case 'stopped':
      return { key: r.id, title: 'Plan stopped', date };
  }
}

/**
 * "Payments" (while Auto invest is on) or "Activity": the latest 4 rows, "See all" opens Activity when there are
 * more. Before a plan's first payment, the next one shows as "Coming up".
 */
export function HoldActivity({ rows, sip }: { rows: FundHistoryRow[]; sip?: Sip }) {
  const list = rows.map(toRow);
  const planPaid = rows.some((r) => r.kind === 'plan' || r.kind === 'missed');
  if (sip?.status === 'active' && !planPaid) list.unshift({ key: 'coming-up', title: 'Coming up', date: sip.next, amount: sip.amount });
  if (!list.length) return null;
  const shown = list.slice(0, 4);
  return (
    <View style={styles.section}>
      <View style={styles.between}>
        <Text role="heading" style={[type.heading, styles.ink]}>
          {sip?.status === 'active' ? 'Payments' : 'Activity'}
        </Text>
        {list.length > 4 ? (
          <Tap feedback="none" role="link" onPress={() => router.push('/activity')} hitSlop={8}>
            <Text style={[type.smallStrong, styles.link]}>See all</Text>
          </Tap>
        ) : null}
      </View>
      <View style={[styles.card, styles.listCard]}>
        {shown.map((r, i) => (
          <View key={r.key} style={[styles.hrow, i < shown.length - 1 && styles.line]}>
            <View style={styles.flex2}>
              <Text style={[type.rowTitle14, styles.ink]}>{r.title}</Text>
              <Text style={[type.sub, { color: r.missed ? colors.down : colors.ink3 }]}>
                {dayMonth(r.date)}
                {r.reason ? ` · ${r.reason}` : ''}
              </Text>
            </View>
            {r.amount != null ? <Text style={[type.metric, r.missed ? styles.struck : styles.ink]}>{usd(r.amount)}</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

// ---- Loops -------------------------------------------------------------------------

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

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink2: { color: colors.ink2 },
  ink3: { color: colors.ink3 },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  strong: { fontFamily: type.bodyStrong.fontFamily, color: colors.ink },
  flex2: { flex: 1, gap: 2 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { backgroundColor: colors.card, borderRadius: radii.card },
  investCard: { padding: 20, gap: 16 },
  valueBlock: { gap: 6 },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radii.schedule,
    backgroundColor: colors.paper,
  },
  planIcon: {
    width: sizes.avatar,
    height: sizes.avatar,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartCard: { padding: 16, gap: 12 },
  chartHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  plot: { flexDirection: 'row', height: CHART_H },
  yAxis: { width: AXIS_W, height: CHART_H },
  yLabel: { position: 'absolute', right: 6 },
  reveal: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  xAxis: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: AXIS_W },
  section: { gap: 12 },
  link: { color: colors.ink, textDecorationLine: 'underline' },
  listCard: { paddingVertical: 4, paddingHorizontal: 16 },
  hrow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  struck: { color: colors.ink4, textDecorationLine: 'line-through' },
  roomCard: { padding: 18, gap: 12 },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.line },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '64%', borderRadius: radii.pill, backgroundColor: colors.ink },
  marker: { position: 'absolute', left: 0, top: -4, width: 2, height: 16, backgroundColor: colors.alert },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, padding: 10, borderRadius: radii.dateTile, backgroundColor: colors.paper, gap: 4 },
  roomText: { color: colors.bodyMuted, lineHeight: 19 },
});
