import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { AlertKind } from '../../../shared/api';
import { Icon, type IconName } from '@/components/icons/Icon';
import { colors, radii, sizes } from '@/theme';

const TILES = {
  paid: require('@/assets/images/tiles/tile-paid.jpg'),
  money: require('@/assets/images/tiles/tile-money.jpg'),
  low: require('@/assets/images/tiles/tile-low.jpg'),
  missed: require('@/assets/images/tiles/tile-missed.jpg'),
};
export type Tile = keyof typeof TILES;

/** §6.11: paid = tile-paid (black icon) · money arrived = tile-money · low cash = tile-low · missed = tile-missed (white icon). */
export const ALERT_LOOK: Record<AlertKind, { tile: Tile; icon: IconName }> = {
  paid: { tile: 'paid', icon: 'check' },
  money: { tile: 'money', icon: 'arrowDown' },
  lowcash: { tile: 'low', icon: 'walletOut' },
  missed: { tile: 'missed', icon: 'missed' },
  buyfail: { tile: 'missed', icon: 'missed' },
  sellfail: { tile: 'missed', icon: 'missed' },
};

/** A grain-image tile with a centred icon (Alerts rows, the empty state, the permission sheet). */
export function AlertTile({
  tile,
  icon,
  size = sizes.alertTile,
  radius = radii.alertTile,
  iconSize = 22,
}: {
  tile: Tile;
  icon: IconName;
  size?: number;
  radius?: number;
  iconSize?: number;
}) {
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: radius }]}>
      <Image source={TILES[tile]} style={StyleSheet.absoluteFill} contentFit="cover" />
      <Icon name={icon} size={iconSize} color={tile === 'missed' ? colors.white : colors.ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
