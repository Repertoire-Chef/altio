import { Image, StyleSheet, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { StrategyLogo } from '@/features/funds/logos';
import { colors, radii, type } from '@/theme';

/**
 * Black circle with a fund's letter (K, L) or "ETF". `onDark` on night skies. An SVG `logo` sits on a white circle
 * (so colour and black logos both show); an image logo fills the circle.
 */
export function Monogram({
  text,
  size = 40,
  onDark = false,
  logo,
}: {
  text: string;
  size?: 40 | 32 | 28;
  onDark?: boolean;
  logo?: StrategyLogo;
}) {
  if (logo && 'image' in logo) {
    return (
      <View aria-hidden style={[styles.circle, styles.imageCircle, { width: size, height: size }]}>
        <Image source={logo.image} style={{ width: size, height: size }} />
      </View>
    );
  }
  if (logo) {
    const mark = Math.round(size * 0.52);
    return (
      <View aria-hidden style={[styles.circle, styles.logoCircle, { width: size, height: size }]}>
        <SvgXml xml={logo.svg} width={mark} height={mark} />
      </View>
    );
  }
  const long = text.length > 1;
  const fontSize = size === 40 ? (long ? 10 : 15) : size === 32 ? (long ? 9 : 13) : long ? 8 : 12;
  return (
    <View
      aria-hidden
      style={[styles.circle, { width: size, height: size, backgroundColor: onDark ? colors.white : colors.ink }]}>
      <Text
        style={[
          type.monoLetter,
          { fontSize, color: onDark ? colors.ink : colors.paper, letterSpacing: long ? fontSize * 0.04 : 0 },
        ]}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  imageCircle: { overflow: 'hidden' },
  logoCircle: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2 },
});
