import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { AlertTile } from '@/features/alerts/AlertTile';
import { colors, radii, sizes, type } from '@/theme';

/** Our sheet before Android's permission prompt — design/screens/Notif-Permission.dc.html (§6.11). */
export function PushSheet({ open, onTurnOn, onNotNow }: { open: boolean; onTurnOn: () => void; onNotNow: () => void }) {
  return (
    <BottomSheet open={open} onClose={onNotNow} label="Get payment alerts" variant="confirm">
      <AlertTile tile="paid" icon="bell" size={sizes.permissionTile} radius={radii.tile} iconSize={26} />
      <View style={styles.text}>
        <Text role="heading" style={[type.permissionTitle, styles.ink]}>
          Get payment alerts?
        </Text>
        <Text style={[type.lead, styles.muted]}>We’ll tell you if a payment misses.</Text>
      </View>
      <View style={styles.buttons}>
        <Button label="Turn on" onPress={onTurnOn} />
        <Button label="Not now" variant="outline" onPress={onNotNow} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  muted: { color: colors.bodyMuted },
  text: { gap: 6 },
  buttons: { gap: 10 },
});
