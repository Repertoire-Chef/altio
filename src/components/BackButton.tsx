import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ChevronLeftIcon } from '@/components/icons';
import { colors, radii, sizes } from '@/theme';
import { Tap } from '@/components/Tap';

/** glass = sign-in screens, solid = white page buttons (Activity). */
export function BackButton({ onPress, variant = 'glass' }: { onPress?: () => void; variant?: 'glass' | 'solid' }) {
  return (
    <Tap
      feedback="icon"
      role="button"
      accessibilityLabel="Back"
      onPress={onPress ?? (() => router.back())}
      hitSlop={6}
      style={[styles.btn, variant === 'solid' && styles.solid]}
      pressedStyle={styles.pressed}>
      <ChevronLeftIcon />
    </Tap>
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
  pressed: { backgroundColor: colors.iconPressed },
});
