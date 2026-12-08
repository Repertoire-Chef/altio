import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { updateNavOnScroll, useNavHidden } from '@/components/NavPill/navVisibility';
import { skies, type SkyName } from '@/constants/skies';
import { colors, durations, easings, radii, shadows, sizes } from '@/theme';

type Props = {
  /** Full height of the sky header (Home 330, fund groups 360, fund pages 230). */
  heroHeight: number;
  sky: SkyName;
  /** object-position Y of the sky image, e.g. '25%'. */
  skyFocusY: `${number}%`;
  /** Big header content; fades out as the header collapses. */
  hero: ReactNode;
  /** Slim row shown in the pinned strip (bottom 12 of the strip, 56 tall). */
  slim: ReactNode;
  /** How far the content overlaps the sky (Home: 60). */
  overlap?: number;
  /** Gap between the header and the content when there is no overlap. */
  gap?: number;
  /** Bottom padding of the scroll content (clears the nav pill). */
  bottomPadding?: number;
  /** Fade content up when the screen gains focus (tab screens, §7.4). */
  fadeOnFocus?: boolean;
  children: ReactNode;
};

/**
 * Collapsing sky header (DESIGN.md §7.1). The header scrolls with the content
 * until a 108pt strip is left, then stays pinned. RN has no `position: sticky`,
 * so a pinned copy of the header's bottom strip is laid over the scroll view
 * and shown from the moment the real header reaches that point.
 */
export function CollapsingSkyScreen({
  heroHeight,
  sky,
  skyFocusY,
  hero,
  slim,
  overlap = 0,
  gap = 22,
  bottomPadding = 130,
  fadeOnFocus = false,
  children,
}: Props) {
  const T = heroHeight - sizes.pinnedStrip;
  const y = useSharedValue(0);
  const lastY = useSharedValue(0);
  const navHidden = useNavHidden();
  const [stuck, setStuck] = useState(false);
  const [slimActive, setSlimActive] = useState(false);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.set(e.contentOffset.y);
      updateNavOnScroll(e.contentOffset.y, lastY, navHidden);
    },
  });

  // Only touch React state when crossing a threshold.
  useAnimatedReaction(
    () => {
      const p = Math.min(1, Math.max(0, y.get() / T));
      const q = Math.min(1, Math.max(0, (p - 0.65) / 0.35));
      return { stuck: y.get() >= T - 0.5, slim: q > 0.5 };
    },
    (now, prev) => {
      if (now.stuck !== prev?.stuck) scheduleOnRN(setStuck, now.stuck);
      if (now.slim !== prev?.slim) scheduleOnRN(setSlimActive, now.slim);
    },
  );

  const fade = useSharedValue(1);
  useFocusEffect(
    useCallback(() => {
      if (!fadeOnFocus) return;
      fade.set(0);
      fade.set(withTiming(1, { duration: durations.fadeUp, easing: easings.standard }));
    }, [fade, fadeOnFocus]),
  );

  const progress = () => {
    'worklet';
    return Math.min(1, Math.max(0, y.get() / T));
  };

  const heroStyle = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - progress() * 1.8) }));
  const slimStyle = useAnimatedStyle(() => {
    const q = Math.min(1, Math.max(0, (progress() - 0.65) / 0.35));
    return { opacity: q, transform: [{ translateY: (1 - q) * 10 }] };
  });
  const contentStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
    transform: [{ translateY: overlap * progress() + (1 - fade.get()) * 8 }],
  }));
  const pinnedStyle = useAnimatedStyle(() => ({ opacity: y.get() >= T - 0.5 ? 1 : 0 }));

  const skyImage = (
    <Image
      source={skies[sky]}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      contentPosition={{ left: '50%', top: skyFocusY }}
    />
  );

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}>
        <View style={[styles.hero, { height: heroHeight }]}>
          {skyImage}
          <Animated.View style={[StyleSheet.absoluteFill, heroStyle]}>{hero}</Animated.View>
          <Animated.View style={[styles.slim, slimStyle]} pointerEvents={slimActive ? 'box-none' : 'none'}>
            {slim}
          </Animated.View>
        </View>
        <Animated.View style={[{ marginTop: overlap ? -overlap : gap }, contentStyle]}>{children}</Animated.View>
      </Animated.ScrollView>

      {/* Pinned strip: the bottom 108pt of the header, shown once stuck. */}
      <Animated.View style={[styles.pinned, pinnedStyle]} pointerEvents={stuck ? 'box-none' : 'none'}>
        <View style={styles.pinnedClip}>
          <View style={[styles.pinnedInner, { height: heroHeight, top: -T }]}>
            {skyImage}
            <View style={styles.slim}>{slim}</View>
          </View>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  hero: {
    overflow: 'hidden',
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    backgroundColor: colors.skyFallback,
  },
  slim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 56,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pinned: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: sizes.pinnedStrip,
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    boxShadow: shadows.pinnedHeader,
  },
  pinnedClip: {
    flex: 1,
    overflow: 'hidden',
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    backgroundColor: colors.skyFallback,
  },
  pinnedInner: { position: 'absolute', left: 0, right: 0 },
});
