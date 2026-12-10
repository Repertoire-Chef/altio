import { StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icons/Icon';
import { colors, radii, sizes } from '@/theme';
import { Tap } from '@/components/Tap';

/** 44pt round white button on a sky (bell, profile, back on Add money). */
export function FrostButton({
  icon,
  label,
  onPress,
  iconSize = 20,
  strokeWidth,
  size = 44,
  onDark = false,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  iconSize?: number;
  strokeWidth?: number;
  /** 44 on big headers, 40 in pinned slim rows. */
  size?: 44 | 40;
  /** Night skies: translucent button with a white icon. */
  onDark?: boolean;
}) {
  return (
    <Tap
      feedback="icon"
      role="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={[styles.btn, { width: size, height: size }, onDark && styles.dark]}
      pressedStyle={onDark ? styles.darkPressed : styles.pressed}>
      <Icon name={icon} size={iconSize} strokeWidth={strokeWidth} color={onDark ? colors.white : colors.ink} />
    </Tap>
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
  pressed: { backgroundColor: colors.iconPressed },
  dark: { backgroundColor: colors.glassOnDark },
  darkPressed: { backgroundColor: colors.tagOnDark },
});
