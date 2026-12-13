import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { Icon, type IconName } from '@/components/icons/Icon';
import { activitySub, FILTERS, groupActivity, type Filter } from '@/features/activity/groupActivity';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { usdSigned } from '@/lib/format';
import { useActivity, type ActivityKind } from '@/api/activity';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { colors, radii, sizes, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

const ICON: Record<ActivityKind, { name: IconName; strokeWidth?: number }> = {
  'sip-paid': { name: 'repeat' },
  'sip-started': { name: 'trendUp' },
  invested: { name: 'plus', strokeWidth: 2 },
  added: { name: 'arrowDown' },
  withdrawn: { name: 'arrowUp', strokeWidth: 2 },
  sold: { name: 'arrowDown', strokeWidth: 2 },
};

/** History — design/screens/Activity.dc.html */
export default function ActivityScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const { paddingTop } = useEdgePadding(56, 0);
  const { items, refetch } = useActivity();
  useRefreshOnFocus(refetch);
  const today = new Date();
  const groups = groupActivity(items ?? [], filter, today);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop }]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton variant="solid" />
        <Text role="heading" style={[type.pageTitle, styles.ink]}>
          Activity
        </Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
        {FILTERS.map((f) => {
          const on = f.key === filter;
          return (
            <Tap feedback="chip" haptic="selection"
              key={f.key}
              role="radio"
              aria-checked={on}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, on && styles.chipOn]}>
              <Text style={[type.chipLabel, { color: on ? colors.white : colors.ink }]}>{f.label}</Text>
            </Tap>
          );
        })}
      </ScrollView>

      {groups.map((g) => (
        <View key={g.title} style={styles.section}>
          <Text style={[type.label, styles.ink2, styles.groupLabel]}>{g.title}</Text>
          <View style={styles.card}>
            {g.items.map((item, i) => {
              const icon = ICON[item.kind];
              return (
                <View key={item.id} style={[styles.row, i < g.items.length - 1 && styles.rowLine]}>
                  <View style={styles.iconCircle}>
                    <Icon name={icon.name} size={18} strokeWidth={icon.strokeWidth} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={[type.rowTitle14, styles.ink]}>{item.title}</Text>
                    <Text style={[type.sub, styles.ink3]}>{activitySub(item, today)}</Text>
                  </View>
                  {item.amount !== undefined ? (
                    <Text style={[type.metric, { color: item.amount > 0 ? colors.up : colors.ink }]}>
                      {usdSigned(item.amount)}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink2: { color: colors.ink2 },
  ink3: { color: colors.ink3 },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, paddingBottom: 130, gap: spacing.sectionTight },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  chipsScroll: { marginHorizontal: -spacing.screenX, flexGrow: 0 },
  chips: { paddingHorizontal: spacing.screenX, gap: 8 },
  chip: {
    height: sizes.chip,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  section: { gap: 8 },
  groupLabel: { paddingHorizontal: 4 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, paddingVertical: 2, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  iconCircle: {
    width: sizes.avatar,
    height: sizes.avatar,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 3 },
});
