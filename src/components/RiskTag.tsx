import { StyleSheet, Text, View } from 'react-native';

import type { RiskLevel } from '@/mock/account';
import { colors, radii, type } from '@/theme';

const LABEL: Record<RiskLevel, string> = { low: 'Lower risk', mid: 'Medium risk', high: 'Higher risk' };
const DOT: Record<RiskLevel, string> = { low: colors.riskLow, mid: colors.riskMid, high: colors.riskHigh };

/** Risk is always a dot + words (DESIGN.md §2). `onDark` for night skies. */
export function RiskTag({ risk, onDark = false }: { risk: RiskLevel; onDark?: boolean }) {
  return (
    <View style={[styles.tag, onDark && styles.dark]}>
      <View style={[styles.dot, { backgroundColor: DOT[risk] }]} />
      <Text style={[type.chip, { color: onDark ? colors.white : colors.ink }]}>{LABEL[risk]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.chip,
    alignSelf: 'flex-start',
  },
  dark: { backgroundColor: colors.tagOnDark },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
});
