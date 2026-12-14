import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FrostButton } from '@/components/FrostButton';
import { Icon } from '@/components/icons/Icon';
import { Tap } from '@/components/Tap';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, radii, spacing, type } from '@/theme';

/** Add money — choose where it comes from (Seeker phones only). design/screens/Add-Choose.dc.html */
export default function AddChoose() {
  const { paddingTop } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  return (
    <View style={[styles.screen, { paddingTop }]}>
      <FrostButton icon="chevronLeft" label="Back" iconSize={18} strokeWidth={2} onPress={() => router.back()} />
      <Text role="heading" style={[type.pageTitle, styles.ink]}>
        Add money
      </Text>
      <View style={styles.list}>
        <Tap feedback="card" role="button" onPress={() => router.push('/add-seeker')} style={styles.row} pressedStyle={styles.rowPressed}>
          <View style={styles.tile}>
            <Image source={require('@/assets/images/tiles/tile-paid.jpg')} style={StyleSheet.absoluteFill} contentFit="cover" />
            <Image source={require('@/assets/images/logos/solana-mark.png')} style={styles.mark} contentFit="contain" />
          </View>
          <View style={styles.text}>
            <Text style={[type.itemTitle, styles.ink]}>From Seeker wallet</Text>
            <Text style={[type.sub, styles.ink3]}>Approve in your wallet</Text>
          </View>
          <Icon name="chevronRight" size={18} strokeWidth={2} color={colors.ink4} />
        </Tap>
        <Tap feedback="card" role="button" onPress={() => router.push('/add-money')} style={styles.row} pressedStyle={styles.rowPressed}>
          <View style={[styles.tile, styles.tilePlain]}>
            <Icon name="walletOut" size={22} />
          </View>
          <View style={styles.text}>
            <Text style={[type.itemTitle, styles.ink]}>From another wallet</Text>
            <Text style={[type.sub, styles.ink3]}>Send USDC on Solana</Text>
          </View>
          <Icon name="chevronRight" size={18} strokeWidth={2} color={colors.ink4} />
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  screen: { flex: 1, backgroundColor: colors.paper, paddingHorizontal: spacing.screenX, gap: 22 },
  list: { gap: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: radii.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line2,
  },
  rowPressed: { backgroundColor: colors.outlinePressed },
  tile: { width: 48, height: 48, borderRadius: radii.alertTile, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tilePlain: { backgroundColor: colors.paper },
  mark: { width: 22, height: 22 },
  text: { flex: 1, gap: 2 },
});
