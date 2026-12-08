import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radii, sizes, type } from '@/theme';

type Props = {
  label: string;
  onPress?: () => void;
  /** primary = black filled, secondary = white outlined (DESIGN.md §2). */
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  leading?: ReactNode;
  /** Receives the label colour so icons can match it. */
  trailing?: (color: string) => ReactNode;
  gap?: number;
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
  style,
  testID,
}: Props) {
  const textColor = disabled ? colors.disabledText : variant === 'primary' ? colors.white : colors.ink;
  return (
    <Pressable
      role="button"
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        disabled ? styles.disabled : variant === 'primary' ? styles.primary : styles.secondary,
        pressed && !disabled && (variant === 'primary' ? styles.primaryPressed : styles.secondaryPressed),
        style,
      ]}>
      <View style={[styles.row, { gap }]}>
        {leading}
        <Text style={[type.button, { color: textColor }]}>{label}</Text>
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
  secondaryPressed: { backgroundColor: colors.card },
  disabled: { backgroundColor: colors.disabledBg },
});
