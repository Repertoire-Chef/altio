import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, sizes, type } from '@/theme';

type Props = {
  label: string;
  onPress?: () => void;
  /**
   * primary = black filled, secondary = outlined on a translucent white
   * (sign-in), outline = outlined on solid white, pale = the "Copied" state.
   */
  variant?: 'primary' | 'secondary' | 'outline' | 'pale';
  disabled?: boolean;
  leading?: ReactNode;
  /** Receives the label colour so icons can match it. */
  trailing?: (color: string) => ReactNode;
  gap?: number;
  /** Label style; 'buttonSm' = 15/500 for 48pt buttons inside cards. */
  textType?: 'button' | 'buttonSm';
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  leading,
  trailing,
  gap = 8,
  textType = 'button',
  style,
  testID,
}: Props) {
  const textColor = disabled
    ? colors.disabledText
    : variant === 'primary'
      ? colors.white
      : variant === 'pale'
        ? colors.paleSkyText
        : colors.ink;
  return (
    <Pressable
      role="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        disabled ? styles.disabled : styles[variant],
        pressed && !disabled && (variant === 'primary' ? styles.primaryPressed : styles.lightPressed),
        style,
      ]}>
      <View style={[styles.row, { gap }]}>
        {leading}
        <Text style={[type[textType], { color: textColor }]}>{label}</Text>
        {trailing?.(textColor)}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: sizes.button,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center' },
  primary: { backgroundColor: colors.ink },
  primaryPressed: { backgroundColor: colors.pressed },
  secondary: { backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.outline },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.outline },
  pale: { backgroundColor: colors.paleSky },
  lightPressed: { backgroundColor: colors.card, borderColor: colors.ink },
  disabled: { backgroundColor: colors.disabledBg },
});
