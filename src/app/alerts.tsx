import { router, useFocusEffect, type Href } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAlerts, useMarkAlertsRead } from '@/api/alerts';
import { useApi } from '@/api/client';
import { BackButton } from '@/components/BackButton';
import { Button } from '@/components/Button';
import { Tap } from '@/components/Tap';
import { ALERT_LOOK, AlertTile } from '@/features/alerts/AlertTile';
import { alertTime, groupAlerts } from '@/features/alerts/groupAlerts';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { pushAllowed, turnOnPush, useOnForeground } from '@/notifications/push';
import { colors, radii, sizes, spacing, type } from '@/theme';

/** Alerts — design/screens/Alerts.dc.html (+ -Empty, -Off), DESIGN.md §6.11. Opened from the bell on Home. */
export default function AlertsScreen() {
  const { paddingTop } = useEdgePadding(56, 0);
  const request = useApi();
  const { data, refetch, isSuccess } = useAlerts();
  useRefreshOnFocus(refetch);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  // Opening the list reads everything; the dots stay on screen for this visit.
  const markRead = useMarkAlertsRead();
  const unread = data?.unread ?? 0;
  useEffect(() => {
    if (isSuccess && unread > 0) markRead();
  }, [isSuccess, unread, markRead]);

  const [on, setOn] = useState<boolean | null>(null);
  const check = useCallback(() => {
    pushAllowed().then(setOn).catch(() => undefined);
  }, []);
  useEffect(check, [check]);
  useOnForeground(check);

  const today = new Date();
  const groups = groupAlerts(data?.alerts ?? [], today);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, { paddingTop }]} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton variant="solid" />
      </View>
      <Text role="heading" style={[type.collectionTitle, styles.ink, styles.title]}>
        Alerts
      </Text>

      {data && !groups.length ? (
        <View style={styles.empty}>
          <AlertTile tile="paid" icon="bell" size={sizes.alertTileLg} radius={radii.alertTileLg} iconSize={30} />
          <Text style={[type.statValue, styles.ink, styles.emptyTitle]}>No alerts yet</Text>
          {on === false ? (
            <>
              <Text style={[type.small, styles.ink3, styles.emptySub]}>Notifications are off</Text>
              <Button
                label="Turn on"
                onPress={() => turnOnPush(request).then(setOn).catch(() => undefined)}
                style={styles.turnOn}
              />
            </>
          ) : null}
        </View>
      ) : null}

      {groups.map((g) => (
        <View key={g.title} style={styles.group}>
          <Text style={[type.label, styles.ink2, styles.groupLabel]}>{g.title}</Text>
          {g.items.map((a) => {
            const look = ALERT_LOOK[a.kind];
            return (
              <Tap
                key={a.id}
                feedback="card"
                role={a.url ? 'link' : undefined}
                disabled={!a.url}
                onPress={() => a.url && router.push(a.url as Href)}
                style={styles.card}>
                <AlertTile tile={look.tile} icon={look.icon} />
                <View style={styles.text}>
                  <Text style={[type.itemTitle, styles.ink]}>{a.title}</Text>
                  <Text style={[type.small, styles.ink2]}>{a.body}</Text>
                </View>
                <View style={styles.side}>
                  <Text style={[type.caption, styles.ink2]}>{alertTime(a.at, today)}</Text>
                  {a.read ? <View style={styles.dotSpace} /> : <View style={styles.dot} accessibilityLabel="Unread" />}
                </View>
              </Tap>
            );
          })}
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
  content: { flexGrow: 1, paddingHorizontal: spacing.screenX, paddingBottom: 40, gap: 12 },
  header: { flexDirection: 'row' },
  title: { marginVertical: 6 },
  group: { gap: 12 },
  groupLabel: { paddingHorizontal: 4 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingLeft: 12, paddingRight: 14, borderRadius: radii.card, backgroundColor: colors.card },
  text: { flex: 1, minWidth: 0, gap: 3 },
  side: { alignItems: 'flex-end', gap: 6 },
  dot: { width: sizes.unreadDot, height: sizes.unreadDot, borderRadius: radii.pill, backgroundColor: colors.unread },
  dotSpace: { height: sizes.unreadDot },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingBottom: 120 },
  emptyTitle: { fontFamily: type.itemTitle.fontFamily },
  emptySub: { marginTop: -6 },
  turnOn: { marginTop: 4, height: sizes.buttonCompact, paddingHorizontal: 24 },
});
