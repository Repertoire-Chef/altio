import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icons/Icon';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import type { Step } from './strategies';
import { colors, durations, easings, radii, shadows, sizes, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** Numbered "How it works" steps (fund groups and fund pages). */
export function HowItWorks({ steps, titleSize = 21 }: { steps: Step[]; titleSize?: 21 | 22 }) {
  return (
    <View style={styles.how}>
      <Text role="heading" style={[titleSize === 22 ? type.sectionTitle : type.heading, styles.ink]}>
        How it works
      </Text>
      {steps.map((s, i) => (
        <View key={s.title} style={styles.step}>
          <View style={styles.num}>
            <Text style={[type.numeral, styles.ink]}>{i + 1}</Text>
          </View>
          <View style={styles.stepText}>
            <Text style={[type.itemTitle, styles.ink]}>{s.title}</Text>
            <Text style={[type.small, styles.stepBody]}>{s.body}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Three facts in a white card, split by thin lines. */
export function StatsCard({ stats }: { stats: { k: string; v: string }[] }) {
  return (
    <View style={styles.stats}>
      {stats.map((s, i) => (
        <View key={s.k} style={[styles.stat, i === 1 && styles.statMid]}>
          <Text style={[type.statKey, styles.ink3]}>{s.k}</Text>
          <Text style={[type.statValue, styles.ink]}>{s.v}</Text>
        </View>
      ))}
    </View>
  );
}

/** Grey info icon + small print at the end of fund pages. */
export function Footnote({ children }: { children: string }) {
  return (
    <View style={styles.footnote}>
      <Icon name="info" size={18} color={colors.ink3} />
      <Text style={[type.footnote, styles.ink3, styles.flex]}>{children}</Text>
    </View>
  );
}

/** Black "Uses borrowed money" note on RWA loop pages. */
export function LeverageNote() {
  return (
    <View role="note" style={styles.note}>
      <Icon name="triangle" color={colors.ember} strokeWidth={2} />
      <Text style={[type.note, styles.noteText]}>
        <Text style={styles.noteStrong}>Uses borrowed money.</Text> If the token’s price drops sharply or borrowing
        gets expensive, the position can be closed automatically and you can lose most of what you put in.
      </Text>
    </View>
  );
}

/** Pill-shaped segmented control (white thumb on a grey track). */
export function Segmented<K extends string>({
  options,
  value,
  onChange,
  height = 36,
  track = colors.segBg,
  muted = colors.ink2,
  label,
}: {
  /** `disabled`: greyed and not tappable (e.g. a chart range longer than the history). */
  options: { key: K; label: ReactNode; disabled?: boolean }[];
  value: K;
  onChange: (k: K) => void;
  height?: number;
  track?: string;
  /** Text colour of the unselected options. */
  muted?: string;
  label: string;
}) {
  // The white thumb slides to the picked option. Until the track is measured, the picked option draws it.
  const reduce = useReducedMotion();
  const [trackW, setTrackW] = useState(0);
  const n = options.length;
  const thumbW = trackW > 0 ? (trackW - SEG_PAD * 2 - SEG_GAP * (n - 1)) / n : 0;
  const index = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useSharedValue(0);
  const placed = useRef(false);
  useEffect(() => {
    if (thumbW === 0) return;
    const to = index * (thumbW + SEG_GAP);
    x.set(placed.current && !reduce ? withTiming(to, { duration: durations.swap, easing: easings.standard }) : to);
    placed.current = true;
  }, [index, thumbW, reduce, x]);
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <View
      role="radiogroup"
      aria-label={label}
      onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      style={[styles.seg, { backgroundColor: track }]}>
      {thumbW > 0 ? <Animated.View pointerEvents="none" style={[styles.segThumb, { width: thumbW }, thumbStyle]} /> : null}
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Tap feedback="chip" haptic="selection"
            key={o.key}
            role="radio"
            aria-checked={on}
            aria-disabled={o.disabled}
            disabled={o.disabled}
            onPress={() => onChange(o.key)}
            style={[styles.segBtn, { height }, on && thumbW === 0 && styles.segOn]}>
            {typeof o.label === 'string' ? (
              <Text style={[on ? type.segmentOn : type.segment, { color: on ? colors.ink : o.disabled ? colors.segOff : muted }]}>{o.label}</Text>
            ) : (
              o.label
            )}
          </Tap>
        );
      })}
    </View>
  );
}

const SEG_PAD = 4;
const SEG_GAP = 4;

/** Outlined filter chip; black when selected. */
export function FilterChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Tap feedback="chip" haptic="selection" role="radio" aria-checked={on} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[type.chipLabel, { color: on ? colors.white : colors.ink }]}>{label}</Text>
    </Tap>
  );
}

/** Fixed bar at the bottom of fund pages with two buttons. */
export function BottomBar({ children }: { children: ReactNode }) {
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  return <View style={[styles.bar, { paddingBottom }]}>{children}</View>;
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  flex: { flex: 1 },
  how: { gap: 14 },
  step: { flexDirection: 'row', gap: 14 },
  num: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { flex: 1, gap: 2 },
  stepBody: { color: colors.ink3, lineHeight: 18 },
  stats: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radii.card,
    paddingVertical: 16,
    paddingHorizontal: 4,
  },
  stat: { flex: 1, paddingVertical: 2, paddingHorizontal: 12, gap: 6 },
  statMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.line },
  footnote: { flexDirection: 'row', gap: 10, paddingHorizontal: 4 },
  note: { borderRadius: radii.card, backgroundColor: colors.ink, padding: 18, flexDirection: 'row', gap: 12 },
  noteText: { flex: 1, color: colors.noteOnDark },
  noteStrong: { color: colors.white, fontFamily: type.noticeTitle.fontFamily },
  seg: { flexDirection: 'row', gap: SEG_GAP, padding: SEG_PAD, borderRadius: radii.pill },
  segBtn: {
    flex: 1,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  segOn: { backgroundColor: colors.card, boxShadow: shadows.chip },
  segThumb: {
    position: 'absolute',
    top: SEG_PAD,
    bottom: SEG_PAD,
    left: SEG_PAD,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    boxShadow: shadows.chip,
  },
  chip: {
    height: sizes.chip,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: spacing.screenX,
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.line2,
    flexDirection: 'row',
    gap: 10,
  },
});
