import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { RiskTag } from '@/components/RiskTag';
import { SkyCard } from '@/components/SkyCard';
import { pct } from '@/lib/format';
import { colors, radii, type } from '@/theme';

import { countLabel, groupOrder, groups, inGroup, useStrategies, type Group, type Strategy } from './strategies';

/** "3 funds" or "Up to 7.45% APY" (the best APY in the group, live). Empty while loading. */
function cardLabel(g: Group, list: Strategy[] | undefined) {
  if (!list) return '';
  const items = inGroup(list, g.key);
  if (g.exploreLabel === 'count') return countLabel(g, items.length);
  const best = Math.max(...items.map((s) => s.metrics?.apyPct ?? -Infinity));
  return Number.isFinite(best) ? `Up to ${pct(best)} APY` : countLabel(g, items.length);
}

/** Auto invest · Explore: one big sky card per group (Funds.dc.html). */
export function ExploreList() {
  const { data } = useStrategies();
  return (
    <>
      {groupOrder.map((key, i) => {
        const g = groups[key];
        const night = g.sky === 'night';
        const fg = night ? colors.white : colors.ink;
        const right = cardLabel(g, data);
        return (
          <SkyCard
            key={key}
            sky={g.sky}
            focusY={g.focusY}
            height={176}
            radius={radii.skyCard}
            padding={18}
            label={right ? `${g.name}, ${right}` : g.name}
            onPress={() => router.push(`/funds/${key}`)}>
            <View style={styles.top}>
              <Text style={[type.label, { color: fg }]}>{String(i + 1).padStart(2, '0')}</Text>
              <RiskTag risk={g.risk} onDark={night} />
            </View>
            <View style={styles.bottom}>
              <View style={styles.text}>
                <Text style={[type.featureTitle, { color: fg }]} numberOfLines={1}>
                  {g.name}
                </Text>
                <Text style={[type.small, styles.blurb, { color: night ? colors.nightMuted : colors.ink2 }]}>{g.blurb}</Text>
              </View>
              <Text style={[type.subStrong, { color: fg }]}>{right ? `${right} →` : '→'}</Text>
            </View>
          </SkyCard>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  text: { flexShrink: 1, gap: 6 },
  blurb: { maxWidth: 230, lineHeight: 18 },
});
