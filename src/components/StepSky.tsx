import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { skies } from '@/constants/skies';
import { colors, radii, type } from '@/theme';

/** 140pt sky card with a "Step N of 2" chip (Email, Code). */
export function StepSky({ step, focusY }: { step: string; focusY: `${number}%` }) {
  return (
    <View style={styles.card}>
      <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: focusY }} />
      <View style={styles.chip}>
        <Text style={[type.chip, { color: colors.ink }]}>{step}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { height: 140, borderRadius: radii.card, overflow: 'hidden', backgroundColor: colors.skyFallback },
  chip: {
    position: 'absolute',
    left: 14,
    bottom: 14,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.chip,
  },
});
