import { StyleSheet, Text, View } from 'react-native';

import type { RiskLevel } from '@/mock/account';
import { colors, radii, type } from '@/theme';

const LABEL: Record<RiskLevel, string> = { low: 'Lower risk', mid: 'Medium risk', high: 'Higher risk' };
export const RISK_DOT: Record<RiskLevel, string> = { low: colors.riskLow, mid: colors.riskMid, high: colors.riskHigh };

type Size = 'sm' | 'md' | 'lg';
const PAD: Record<Size, { paddingVertical: number; paddingHorizontal: number; fontSize: number }> = {
  sm: { paddingVertical: 5, paddingHorizontal: 10, fontSize: 11 }, // slim rows
  md: { paddingVertical: 5, paddingHorizontal: 10, fontSize: 12 }, // cards
  lg: { paddingVertical: 6, paddingHorizontal: 12, fontSize: 12 }, // big sky headers
};

/**
 * Risk is always a dot + words (DESIGN.md §2). `onDark` for night skies.
 * `label` overrides the words, e.g. "RWA vault · Lower risk".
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
        {label ?? LABEL[risk]}
      </Text>
    </View>
  );
}

/** Plain "● Medium" used in fund lists (no pill). */
export function RiskDot({ risk, label }: { risk: RiskLevel; label: string }) {
  return (
    <View style={styles.plain}>
      <View style={[styles.dot, { backgroundColor: RISK_DOT[risk] }]} />
      <Text style={[type.subStrong, { color: colors.ink2 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radii.pill, alignSelf: 'flex-start' },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
  plain: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
