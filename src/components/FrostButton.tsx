import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icons/Icon';
import { colors, radii, sizes } from '@/theme';

/** 44pt round white button on a sky (bell, profile, back on Add money). */
export function FrostButton({
  icon,
  label,
  onPress,
  iconSize = 20,
  strokeWidth,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  iconSize?: number;
  strokeWidth?: number;
}) {
  return (
    <Pressable
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed]}>
      <Icon name={icon} size={iconSize} strokeWidth={strokeWidth} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: radii.pill,
    backgroundColor: colors.frost,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: colors.card },
});
