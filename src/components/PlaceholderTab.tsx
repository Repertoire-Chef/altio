import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TabScreen } from '@/components/TabScreen';
import { skies, type SkyName } from '@/constants/skies';
import { colors, radii, spacing, type } from '@/theme';

type Props = { title: string; subtitle: string; sky: SkyName; night?: boolean };

const GHOST_ROWS: number[][] = [
  [40, 80, 65],
  [55, 90, 70],
  [35, 85, 60],
  [50, 75, 66],
  [50, 75, 66],
  [50, 75, 66],
  [50, 75, 66],
  [50, 75, 66],
];

/**
 * Tab content from design/screens/Nav-Motion.dc.html: sky header with title,
 * then placeholder cards. Home and Funds get their real screens in phases 3–4.
 */
export function PlaceholderTab({ title, subtitle, sky, night = false }: Props) {
  const fg = night ? colors.white : colors.ink;
  // Night skies need light status-bar icons.
  useFocusEffect(useCallback(() => setStatusBarStyle(night ? 'light' : 'dark'), [night]));
  return (
    <TabScreen>
      <View style={styles.stack}>
        <View style={[styles.sky, { backgroundColor: night ? colors.skyFallbackNight : colors.skyFallback }]}>
          <Image
            source={skies[sky]}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition={{ left: '50%', top: '30%' }}
            transition={350}
          />
          <View style={styles.skyText}>
            <Text style={[type.screenTitle, { color: fg }]}>{title}</Text>
            <Text style={[type.body, { color: fg }]}>{subtitle}</Text>
          </View>
        </View>

        <View style={styles.cards}>
          {GHOST_ROWS.map((row, i) => (
            <View key={i} style={styles.card}>
              {row.map((w, j) => (
                <View key={j} style={[styles.ghost, { width: `${w}%` }]} />
              ))}
            </View>
          ))}
        </View>
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sectionTight },
  sky: {
    height: 280,
    overflow: 'hidden',
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
  },
  skyText: {
    flex: 1,
    paddingTop: 60,
    paddingHorizontal: spacing.screenX,
    paddingBottom: 26,
    justifyContent: 'flex-end',
    gap: 8,
  },
  cards: { paddingHorizontal: spacing.screenX, gap: 14 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, padding: 18, gap: 12 },
  ghost: { height: 14, borderRadius: radii.ghost, backgroundColor: colors.stone },
});
