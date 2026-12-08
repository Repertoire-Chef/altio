import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ChevronLeftIcon } from '@/components/icons';
import { colors, radii, sizes } from '@/theme';

/** glass = sign-in screens, solid = white page buttons (Activity). */
export function BackButton({ onPress, variant = 'glass' }: { onPress?: () => void; variant?: 'glass' | 'solid' }) {
  return (
    <Pressable
      role="button"
      accessibilityLabel="Back"
      onPress={onPress ?? (() => router.back())}
      hitSlop={6}
      style={({ pressed }) => [styles.btn, variant === 'solid' && styles.solid, pressed && styles.pressed]}>
      <ChevronLeftIcon />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: sizes.iconButton,
    height: sizes.iconButton,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Strong,
    backgroundColor: colors.glass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solid: { backgroundColor: colors.card },
  pressed: { backgroundColor: colors.card },
});
