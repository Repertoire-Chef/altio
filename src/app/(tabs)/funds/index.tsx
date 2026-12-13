import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TabScreen } from '@/components/TabScreen';
import { ExploreList } from '@/features/funds/ExploreList';
import { Segmented } from '@/features/funds/parts';
import { InvestedList } from '@/features/funds/InvestedList';
import { SipList } from '@/features/funds/SipList';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { Icon } from '@/components/icons/Icon';
import { colors, radii, sizes, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

type Tab = 'explore' | 'invested' | 'recurring';

/**
 * Auto invest — design/screens/Inv-Explore, Inv-Invested and Inv-Recurring.dc.html (§6.10).
 * `?tab=invested` / `?tab=recurring` open those tabs.
 */
export default function FundsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = params.tab === 'invested' || params.tab === 'recurring' ? params.tab : 'explore';
  const setTab = (t: Tab) => router.setParams({ tab: t });
  const { paddingTop } = useEdgePadding(60, 0);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  return (
    <TabScreen>
      <View style={[styles.content, { paddingTop }]}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text role="heading" style={[type.tabTitle, styles.ink]}>
              Auto invest
            </Text>
            <Text style={[type.body, styles.lead]}>Pick what to invest in. We buy it for you every week or month.</Text>
          </View>
          {/* Search is not designed yet. */}
          <Tap feedback="icon" role="button" accessibilityLabel="Search" style={styles.iconBtn} pressedStyle={styles.iconPressed}>
            <Icon name="search" />
          </Tap>
        </View>

        <View style={styles.seg}>
          <Segmented
            label="Auto invest view"
            value={tab}
            onChange={setTab}
            height={40}
            track={colors.stone}
            muted={colors.bodyMuted}
            options={[
              { key: 'explore', label: 'Explore' },
              { key: 'invested', label: 'Invested' },
              { key: 'recurring', label: 'Recurring' },
            ]}
          />
        </View>

        {tab === 'explore' ? (
          <ExploreList />
        ) : tab === 'invested' ? (
          <InvestedList />
        ) : (
          <SipList onStartAnother={() => setTab('explore')} />
        )}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  content: { paddingHorizontal: spacing.screenX, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 },
  headerText: { flex: 1, gap: 6 },
  lead: { color: colors.bodyMuted, lineHeight: 20 },
  iconBtn: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Strong,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPressed: { backgroundColor: colors.iconPressed },
  seg: { marginTop: 6 },
});
