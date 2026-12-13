import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Monogram } from '@/components/Monogram';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { RISK_DOT } from '@/components/RiskTag';
import type { Strategy } from '@/features/funds/strategies';
import { colors, radii, sizes, type } from '@/theme';
import { Tap } from '@/components/Tap';

/**
 * Back · chip · "1/2", then the two-part progress bar.
 * The chip names the strategy (Start a SIP), or `title` ("Sell S&P 500"); without a strategy it reads "Withdraw".
 */
export function FlowHeader({ fund, title, step }: { fund?: Strategy; title?: string; step: 1 | 2 }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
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
          {fund ? (
            <>
              <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} size={28} />
              <Text style={[type.fieldLabel, styles.chipName]}>{title ?? fund.name}</Text>
              <View style={[styles.dot, { backgroundColor: RISK_DOT[fund.risk] }]} />
            </>
          ) : (
            <>
              <View style={styles.chipIcon}>
                <Icon name="arrowUp" size={14} strokeWidth={2.2} color={colors.white} />
              </View>
              <Text style={[type.fieldLabel, styles.chipName]}>Withdraw</Text>
            </>
          )}
        </View>
        <Text style={[type.numeral, styles.step]}>{step}/2</Text>
      </View>
      <View aria-label={`Step ${step} of 2`} style={styles.bars}>
        <View style={[styles.bar, styles.barOn]} />
        <View style={[styles.bar, step === 2 && styles.barOn]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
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
  chipName: { color: colors.ink, fontFamily: type.bodyStrong.fontFamily },
  chipIcon: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: radii.pill, borderWidth: 1, borderColor: colors.riskRing },
  step: { width: sizes.iconButton, textAlign: 'right', color: colors.ink3 },
  bars: { flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: radii.pill, backgroundColor: colors.line2Strong },
  barOn: { backgroundColor: colors.ink },
});
