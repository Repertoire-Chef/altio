import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Monogram } from '@/components/Monogram';
import { Tap } from '@/components/Tap';
import type { Holding } from '@/api/holdings';
import type { Sip } from '@/api/plans';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { usd } from '@/lib/format';
import { colors, radii, type } from '@/theme';

import { useStrategies, type Strategy } from './strategies';

/** One position: the fund, its plan (if on or paused), what it is worth and what it has made. */
export type Investment = { fundId: string; value: number; putIn: number; sip?: Sip };

/** Every fund the user holds, largest value first, with its plan when one is on or paused (§6.10). */
export function investments(holdings: Holding[] | undefined, sips: Sip[]): Investment[] {
  return (holdings ?? [])
    .filter((h) => h.value > 0 || h.putIn > 0)
    .map((h) => ({ fundId: h.fundId, value: h.value, putIn: h.putIn, sip: sips.find((s) => s.fundId === h.fundId) }))
    .sort((a, b) => b.value - a.value);
}

/** Whether any of these positions is a token fund, valued at CoinGecko prices (so its list needs a DataCredit). */
export function usesCoinGecko(items: Investment[], strategies: Strategy[] | undefined) {
  return items.some((it) => strategies?.find((s) => s.id === it.fundId)?.kind === 'token');
}

/** "+$5.43 · +4.9%" / "−$3.90 · −1.6%". */
export function gainText(value: number, putIn: number) {
  const gain = value - putIn;
  const p = putIn > 0 ? (gain / putIn) * 100 : 0;
  const sign = gain < 0 ? '−' : '+';
  return `${sign}${usd(Math.abs(gain))} · ${sign}${Math.abs(p).toFixed(1)}%`;
}

const planLine = (sip?: Sip) =>
  !sip ? undefined : sip.status === 'paused' ? 'Paused' : `$${sip.amount} ${sip.schedule.every === 'week' ? 'a week' : 'a month'}`;

/** The rows card: Invested tab (all) and Home's "Your investments" (top 3). A row opens the fund page. */
export function InvestmentRows({ items }: { items: Investment[] }) {
  const { data: strategies } = useStrategies();
  return (
    <View style={styles.card}>
      {items.map((it, i) => {
        const fund = strategies?.find((s) => s.id === it.fundId);
        if (!fund) return null;
        const line = planLine(it.sip);
        const down = it.value < it.putIn;
        return (
          <Tap
            feedback="row"
            key={it.fundId}
            role="link"
            accessibilityLabel={`${fund.name}, ${usd(it.value)}`}
            onPress={() => router.push(`/fund/${fund.id}`)}
            style={[styles.row, i > 0 && styles.divider]}
            pressedStyle={styles.pressed}>
            <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} />
            <View style={styles.name}>
              <Text style={[type.itemTitle, styles.ink]} numberOfLines={1}>
                {fund.name}
              </Text>
              {line ? <Text style={[type.sub, styles.ink3]}>{line}</Text> : null}
            </View>
            <View style={styles.right}>
              <Text style={[type.rowValue, styles.ink]}>{usd(it.value)}</Text>
              <Text style={[type.subStrong, { color: down ? colors.down : colors.up }]}>{gainText(it.value, it.putIn)}</Text>
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, paddingHorizontal: 16, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  pressed: { opacity: 0.6 },
  name: { flex: 1, minWidth: 0, gap: 3 },
  right: { alignItems: 'flex-end', gap: 3 },
});
