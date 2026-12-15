import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CollapsingSkyScreen } from '@/components/CollapsingSkyScreen';
import { DataCredit } from '@/components/DataCredit';
import { FrostButton } from '@/components/FrostButton';
import { Monogram } from '@/components/Monogram';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { RiskDot, riskLabel, RiskTag } from '@/components/RiskTag';
import { FilterChip, HowItWorks, LeverageNote } from '@/features/funds/parts';
import { countLabel, groups, inGroup, listMetric, sourceLine, useStrategies, type StrategyGroup } from '@/features/funds/strategies';
import { colors, radii, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** Strategy group — design/screens/Group-Core / -Stocks / -Income / -Lending / -HighRisk.dc.html */
export default function FundGroupScreen() {
  const { group } = useLocalSearchParams<{ group: string }>();
  const g = groups[group as StrategyGroup] ?? groups.core;
  const [filter, setFilter] = useState(0);
  const { data } = useStrategies();
  const all = inGroup(data, g.key);
  const match = g.filters[filter]?.match;
  const list = match ? all.filter(match) : all;
  const count = data ? countLabel(g, list.length) : '';
  const night = g.sky === 'night';
  const fg = night ? colors.white : colors.ink;
  const muted = night ? colors.nightMuted : colors.ink2;
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/funds'));

  return (
    <CollapsingSkyScreen
      key={g.key}
      heroHeight={360}
      sky={g.sky}
      skyFocusY={g.focusY}
      night={night}
      gap={24}
      hero={
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <FrostButton icon="chevronLeft" label="Back to Funds" iconSize={18} strokeWidth={2} onDark={night} onPress={back} />
            <RiskTag risk={g.risk} onDark={night} size="lg" label={riskLabel(g.risk)} />
          </View>
          <View style={styles.heroText}>
            <Text role="heading" style={[type.screenTitle, { color: fg }]}>
              {g.name}
            </Text>
            <Text style={[type.body, styles.intro, { color: muted }]}>{g.intro}</Text>
          </View>
        </View>
      }
      slim={
        <>
          <FrostButton icon="chevronLeft" label="Back to Funds" size={40} iconSize={18} strokeWidth={2} onPress={back} />
          <View style={styles.slimText}>
            <Text style={[type.slimTitle, { color: fg }]} numberOfLines={1}>
              {g.name}
            </Text>
            <Text style={[type.slimLabel, styles.regular, { color: muted }]}>{count}</Text>
          </View>
          <RiskTag risk={g.risk} onDark={night} size="sm" label={g.riskShort} />
        </>
      }>
      <View style={styles.content}>
        {g.key === 'leveraged' ? <LeverageNote /> : null}

        <View style={styles.section}>
          <View style={styles.pickRow}>
            <Text role="heading" style={[type.sectionTitle, styles.ink]}>
              Pick one
            </Text>
            <Text style={[type.small, { color: colors.ink3 }]}>{count}</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            role="radiogroup"
            aria-label="Filter"
            style={styles.chipsScroll}
            contentContainerStyle={styles.chips}>
            {g.filters.map((f, i) => (
              <FilterChip key={f.label} label={f.label} on={i === filter} onPress={() => setFilter(i)} />
            ))}
          </ScrollView>
          <View style={[styles.listCard, !list.length && styles.listEmpty]}>
            {list.map((f, i) => (
              <Tap feedback="row"
                key={f.id}
                role="link"
                onPress={() => router.push(`/fund/${f.id}`)}
                style={[styles.row, i < list.length - 1 && styles.rowLine]} pressedStyle={styles.rowPressed}>
                <Monogram text={f.mono} logo={STRATEGY_LOGOS[f.id]} />
                <View style={styles.rowText}>
                  <Text style={[type.itemTitle, styles.ink]}>{f.name}</Text>
                  <Text style={[type.sub, { color: colors.ink3 }]}>{sourceLine(f)}</Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={[type.metric, styles.ink]}>{listMetric(f)}</Text>
                  <RiskDot risk={f.risk} />
                </View>
              </Tap>
            ))}
          </View>
          {list.some((f) => f.kind === 'token') ? <DataCredit /> : null}
        </View>

        <HowItWorks steps={g.steps} titleSize={22} />
      </View>
    </CollapsingSkyScreen>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  regular: { fontFamily: type.sub.fontFamily },
  hero: {
    flex: 1,
    paddingTop: 56,
    paddingHorizontal: spacing.screenX,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroText: { gap: 10 },
  intro: { lineHeight: 20, maxWidth: 320 },
  slimText: { flex: 1, minWidth: 0, gap: 1 },
  content: { paddingHorizontal: spacing.screenX, gap: 24 },
  section: { gap: 12 },
  pickRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chipsScroll: { marginHorizontal: -spacing.screenX, flexGrow: 0 },
  chips: { paddingHorizontal: spacing.screenX, gap: 8 },
  listCard: { backgroundColor: colors.card, borderRadius: radii.card, paddingVertical: 4, paddingHorizontal: 16 },
  listEmpty: { minHeight: 76 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rowPressed: { backgroundColor: colors.rowPressed },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
});
