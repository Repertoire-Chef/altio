import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { Icon } from '@/components/icons/Icon';
import { Tap } from '@/components/Tap';
import { pct, usd, usdCompact, usdSigned } from '@/lib/format';
import {
  ESTIMATE_DEFAULT_STEP,
  ESTIMATE_PERIODS,
  ESTIMATE_STEPS,
  estimate,
  type EstimateMode,
  type EstimatePeriod,
} from '@/lib/sip';
import { colors, radii, type } from '@/theme';

import { Segmented } from './parts';
import { estimateNote, rateOf, type Strategy } from './strategies';

/**
 * Chart height (DESIGN.md §6.6, §7.7). Bars stop at the top line, and the plot clips their bounce; while the
 * total is above the scale the 2px line at the top shows it, until the scale catches up.
 */
const H = 132;
const Y_AXIS = 40;
const BAR_EASE = Easing.bezier(0.3, 1.15, 0.4, 1);
const LABEL_EASE = Easing.bezier(0.2, 0.8, 0.2, 1);
/** The scale follows the bars after this long. */
const SCALE_DELAY = 420;
const TWEEN_MS = 650;

/**
 * "Estimate earnings" card on strategy pages before investing (DESIGN.md §6.6). Uses the past year's return
 * for tokens and today's APY otherwise; a negative past year shows as a loss. Hidden until the rate is known.
 */
export function EstimateCard({ fund }: { fund: Strategy }) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<EstimateMode>('week');
  const [idx, setIdx] = useState(ESTIMATE_DEFAULT_STEP);
  const [period, setPeriod] = useState<EstimatePeriod>('1Y');
  const steps = ESTIMATE_STEPS[mode];
  const amount = steps[idx];
  const per = ESTIMATE_PERIODS.find((p) => p.key === period) ?? ESTIMATE_PERIODS[1];
  const rate = rateOf(fund);
  const e = estimate(mode, amount, per.years, rate ?? 0);

  // §7.7: bars move against the current scale first; the scale catches up after SCALE_DELAY.
  const axis = useLagged(e.axisMax, reduce ? 0 : SCALE_DELAY);
  const over = e.total > axis;
  const shown = useTween(e.total, reduce ? 0 : TWEEN_MS);
  const shownEarnings = e.total > 0 ? shown * (e.earnings / e.total) : 0;

  const pickMode = (m: EstimateMode) => {
    if (m === mode) return;
    setMode(m);
    setIdx(ESTIMATE_DEFAULT_STEP);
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
            {usdCompact(amount)} {mode === 'week' ? 'a week' : 'a month'}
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
          label="How often"
          value={mode}
          onChange={pickMode}
          options={[
            { key: 'week', label: 'Every week' },
            { key: 'month', label: 'Every month' },
          ]}
        />
        <View style={styles.result}>
          <Text style={[type.small, { color: colors.ink3 }]}>Projected value · {per.inWords}</Text>
          <Text style={[type.estimate, styles.ink]}>{usd(shown)}</Text>
          <Text style={[type.small, { color: colors.ink2 }]}>
            You put in <Text style={styles.strong}>{usd(e.invested)}</Text> · earnings{' '}
            <Text style={styles.strong}>{usdSigned(shownEarnings)}</Text>
          </Text>
        </View>

        <View style={styles.chartBlock}>
          <View style={styles.chartRow}>
            <View style={styles.yAxis} aria-hidden>
              <YLabel key={`t${axis}`} text={usdCompact(axis)} y={0} animate={!reduce} />
              <YLabel key={`m${axis}`} text={usdCompact(axis / 2)} y={H / 2} animate={!reduce} />
              <YLabel text="$0" y={H} animate={false} />
            </View>
            <View
              style={styles.plot}
              role="img"
              aria-label={`Projected value ${usd(e.total)} ${per.inWords}; scale up to ${usdCompact(axis)}`}>
              <Svg style={StyleSheet.absoluteFill} width="100%" height={H}>
                <Line x1="0" x2="100%" y1={0.5} y2={0.5} stroke={colors.line2} strokeWidth={1} strokeDasharray="3 3" />
                <Line x1="0" x2="100%" y1={H / 2} y2={H / 2} stroke={colors.line2} strokeWidth={1} strokeDasharray="3 3" />
                <Line x1="0" x2="100%" y1={H - 0.5} y2={H - 0.5} stroke={colors.outline} strokeWidth={1} />
              </Svg>
              <View style={styles.bars}>
                {e.points.map((p, i) => {
                  const hTot = Math.min(1, p.value / axis) * H;
                  const hInv = Math.min(hTot, Math.min(1, p.invested / axis) * H);
                  return (
                    <Bar key={i} index={i} inv={Math.max(2, hInv)} earn={Math.max(1.5, hTot - hInv)} instant={reduce} />
                  );
                })}
              </View>
              <OverCap on={over} instant={reduce} />
            </View>
          </View>
          <Animated.View key={period} entering={FadeIn.duration(400)} style={styles.xTicks} aria-hidden>
            {per.ticks.map((t) => (
              <Text key={t} style={[type.axis, { color: colors.ink3 }]}>
                {t}
              </Text>
            ))}
          </Animated.View>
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

/** `value`, but each change arrives `delay` ms later; a newer change cancels a pending one. */
function useLagged(value: number, delay: number) {
  const [lagged, setLagged] = useState(value);
  useEffect(() => {
    if (lagged === value) return;
    const t = setTimeout(() => setLagged(value), delay);
    return () => clearTimeout(t);
  }, [value, lagged, delay]);
  return lagged;
}

/** Counts from what is on screen to `value` over `ms` (ease-out cubic). */
function useTween(value: number, ms: number) {
  const [shown, setShown] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const from = current.current;
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const q = ms === 0 ? 1 : Math.min(1, (Date.now() - t0) / ms);
      const v = from + (value - from) * (1 - Math.pow(1 - q, 3));
      current.current = v;
      setShown(v);
      if (q < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** One bar: grey (money put in) under black (earnings), heights animated with a slight overshoot. */
function Bar({ index, inv, earn, instant }: { index: number; inv: number; earn: number; instant: boolean }) {
  const hInv = useSharedValue(inv);
  const hEarn = useSharedValue(earn);
  useEffect(() => {
    const to = (h: number) => (instant ? h : withDelay(index * 22, withTiming(h, { duration: 500, easing: BAR_EASE })));
    hInv.set(to(inv));
    hEarn.set(to(earn));
  }, [inv, earn, index, instant, hInv, hEarn]);
  const invStyle = useAnimatedStyle(() => ({ height: hInv.get() }));
  const earnStyle = useAnimatedStyle(() => ({ height: hEarn.get() }));
  return (
    <View style={styles.barCol}>
      <Animated.View style={[styles.earn, earnStyle]} />
      <Animated.View style={[styles.inv, invStyle]} />
    </View>
  );
}

/** Y-axis value; a new value fades in while sliding up 8px. */
function YLabel({ text, y, animate }: { text: string; y: number; animate: boolean }) {
  const p = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (animate) p.set(withTiming(1, { duration: 450, easing: LABEL_EASE }));
  }, [animate, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: (1 - p.get()) * 8 }] }));
  return (
    <Animated.View style={[styles.yLabel, { top: y - 7 }, style]}>
      <Text style={[type.axisValue, { color: colors.ink3 }]}>{text}</Text>
    </Animated.View>
  );
}

/** 2px line at the top while the new total is above the current scale. */
function OverCap({ on, instant }: { on: boolean; instant: boolean }) {
  const o = useSharedValue(0);
  useEffect(() => {
    const target = on ? 0.9 : 0;
    o.set(instant ? target : withTiming(target, { duration: 250 }));
  }, [on, instant, o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View pointerEvents="none" style={[styles.cap, style]} />;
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
    <Tap
      feedback="icon"
      role="button"
      accessibilityLabel={label}
      aria-disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={[styles.stepBtn]}
      pressedStyle={styles.stepPressed}>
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
  amount: { minWidth: 100, textAlign: 'center' },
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
  chartBlock: { gap: 8, paddingTop: 6 },
  chartRow: { flexDirection: 'row', gap: 6 },
  yAxis: { width: Y_AXIS, height: H },
  yLabel: { position: 'absolute', right: 0, height: 14, justifyContent: 'center' },
  plot: { flex: 1, height: H, overflow: 'hidden' },
  bars: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  earn: { backgroundColor: colors.ink, borderTopLeftRadius: radii.bar, borderTopRightRadius: radii.bar },
  inv: { backgroundColor: colors.barInvested },
  cap: { position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: colors.ink },
  xTicks: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: Y_AXIS + 6 },
  legend: { flexDirection: 'row', gap: 14, marginLeft: Y_AXIS + 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: radii.swatch },
  periods: { padding: 4, borderTopWidth: 1, borderTopColor: colors.line },
  disclaimer: { paddingHorizontal: 16, paddingBottom: 16, lineHeight: 16, color: colors.ink3 },
});
