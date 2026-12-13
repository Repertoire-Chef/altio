import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAlerts } from '@/api/alerts';
import { FrostButton } from '@/components/FrostButton';

/** Home's top-right buttons: the bell (blue dot while alerts are unread) opens Alerts; Profile opens Profile. */
export function HeaderButtons() {
  const unread = useAlerts().data?.unread ?? 0;
  return (
    <View style={styles.row}>
      <FrostButton icon="bell" label={unread ? `Alerts, ${unread} new` : 'Alerts'} dot={unread > 0} onPress={() => router.push('/alerts')} />
      <FrostButton icon="profile" label="Profile" onPress={() => router.push('/profile')} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 8 } });
