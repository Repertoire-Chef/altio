import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { RiskTag } from '@/components/RiskTag';
import { SkyCard } from '@/components/SkyCard';
import { countLabel, fundsIn, groupOrder, groups } from '@/mock/funds';
import { colors, radii, type } from '@/theme';

/** Funds · Explore: one big sky card per fund group. */
export function ExploreList() {
  return (
    <>
      {groupOrder.map((key, i) => {
        const g = groups[key];
        const night = g.sky === 'night';
        const fg = night ? colors.white : colors.ink;
        const count = countLabel(g, fundsIn(key).length);
        return (
          <SkyCard
            key={key}
            sky={g.sky}
            focusY={key === 'income' ? '30%' : g.focusY}
            height={216}
            radius={radii.skyCard}
            padding={18}
            label={`${g.name}, ${count}`}
            onPress={() => router.push(`/funds/${key}`)}>
            <View style={styles.top}>
              <Text style={[type.label, { color: fg }]}>{String(i + 1).padStart(2, '0')}</Text>
              <RiskTag risk={g.risk} onDark={night} />
            </View>
            <View style={styles.bottom}>
              <View style={styles.text}>
                <Text style={[type.collectionTitle, { color: fg }]}>{g.name}</Text>
                <Text style={[type.small, styles.blurb, { color: night ? colors.nightMuted : colors.ink2 }]}>{g.blurb}</Text>
              </View>
              <Text style={[type.subStrong, { color: fg }]}>{count} →</Text>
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
