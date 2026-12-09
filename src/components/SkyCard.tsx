import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { skies, type SkyName } from '@/constants/skies';
import { colors, radii } from '@/theme';

/** Tappable card with a sky background (fund groups, "Worth a look"). */
export function SkyCard({
  sky,
  focusY,
  height,
  onPress,
  label,
  radius = radii.card,
  padding = 16,
  children,
}: {
  sky: SkyName;
  focusY: `${number}%`;
  height: number;
  onPress?: () => void;
  label: string;
  radius?: number;
  padding?: number;
  children: ReactNode;
}) {
  return (
    <Pressable
      role="link"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { height, borderRadius: radius, padding }, pressed && styles.pressed]}>
      <Image source={skies[sky]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: focusY }} />
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    overflow: 'hidden',
    padding: 16,
    justifyContent: 'space-between',
    backgroundColor: colors.skyFallback,
  },
  pressed: { opacity: 0.9 },
});
