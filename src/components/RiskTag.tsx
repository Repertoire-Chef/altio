import { StyleSheet, Text, View } from 'react-native';

import type { RiskLevel } from '../../shared/api';
import { colors, radii, type } from '@/theme';

const WORD: Record<RiskLevel, string> = { low: 'Lower', mid: 'Medium', midhigh: 'Medium to high', high: 'High' };
/** Short words for list rows and slim headers: "Lower", "Medium", "Med–high", "High". */
const SHORT: Record<RiskLevel, string> = { low: 'Lower', mid: 'Medium', midhigh: 'Med–high', high: 'High' };
export const RISK_DOT: Record<RiskLevel, string> = {
  low: colors.riskLow,
  mid: colors.riskMid,
  midhigh: colors.riskMidHigh,
  high: colors.riskHigh,
};
/** "Lower risk", "Medium to high risk"… */
export const riskLabel = (r: RiskLevel) => `${WORD[r]} risk`;
export const riskShort = (r: RiskLevel) => SHORT[r];

type Size = 'sm' | 'md' | 'lg';
const PAD: Record<Size, { paddingVertical: number; paddingHorizontal: number; fontSize: number }> = {
  sm: { paddingVertical: 5, paddingHorizontal: 10, fontSize: 11 }, // slim rows
  md: { paddingVertical: 5, paddingHorizontal: 10, fontSize: 12 }, // cards
  lg: { paddingVertical: 6, paddingHorizontal: 12, fontSize: 12 }, // big sky headers
};

/**
 * Risk is always a ringed dot + words (DESIGN.md §2). `onDark` for night skies.
 * `label` overrides the words, e.g. "Core fund · Lower risk".
 */
export function RiskTag({
  risk,
  onDark = false,
  label,
  size = 'md',
}: {
  risk: RiskLevel;
  onDark?: boolean;
  label?: string;
  size?: Size;
}) {
  const { fontSize, ...pad } = PAD[size];
  return (
    <View style={[styles.tag, pad, { backgroundColor: onDark ? colors.tagOnDark : size === 'md' ? colors.chip : colors.chipStrong }]}>
      <View style={[styles.dot, { backgroundColor: RISK_DOT[risk] }]} />
      <Text style={[type.chip, { fontSize, color: onDark ? colors.white : colors.ink }]} numberOfLines={1}>
        {label ?? riskLabel(risk)}
      </Text>
    </View>
  );
}

/** Plain "● Medium" used in strategy lists (no pill). */
export function RiskDot({ risk, label = riskShort(risk) }: { risk: RiskLevel; label?: string }) {
  return (
    <View style={styles.plain}>
      <View style={[styles.dot, { backgroundColor: RISK_DOT[risk] }]} />
      <Text style={[type.subStrong, { color: colors.ink2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radii.pill, alignSelf: 'flex-start' },
  // 8pt dot with a 1pt white ring drawn outside it (DESIGN.md §2).
  dot: { width: 10, height: 10, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.riskRing },
  plain: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
