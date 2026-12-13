import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { setStatusBarStyle } from "expo-status-bar";
import {
  useCallback,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import {
  updateNavOnScroll,
  useNavHidden,
} from "@/components/NavPill/navVisibility";
import { skies, type SkyName } from "@/constants/skies";
import { colors, durations, easings, radii, shadows, sizes } from "@/theme";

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
  /** Night sky: dark fallback colour and light status bar. */
  night?: boolean;
  /** Extra layers over the screen (bottom action bars). */
  overlay?: ReactNode;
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
  night = false,
  overlay,
  children,
}: Props) {
  const T = heroHeight - sizes.pinnedStrip;
  const y = useSharedValue(0);
  const lastY = useSharedValue(0);
  const navHidden = useNavHidden();
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.set(e.contentOffset.y);
      updateNavOnScroll(e.contentOffset.y, lastY, navHidden);
    },
  });

  useFocusEffect(
    useCallback(() => setStatusBarStyle(night ? "light" : "dark"), [night]),
  );
  const fallback = {
    backgroundColor: night ? colors.skyFallbackNight : colors.skyFallback,
  };

  const fade = useSharedValue(1);
  useFocusEffect(
    useCallback(() => {
      if (!fadeOnFocus) return;
      fade.set(0);
      fade.set(
        withTiming(1, { duration: durations.fadeUp, easing: easings.standard }),
      );
    }, [fade, fadeOnFocus]),
  );

  // Each style reads `y` itself: a worklet helper captured from the component (a shared `progress()`) left these
  // styles frozen on Android after the screen re-rendered while scrolled.
  const heroStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, y.get() / T));
    return { opacity: Math.max(0, 1 - p * 1.8) };
  });
  const slimStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, y.get() / T));
    const q = Math.min(1, Math.max(0, (p - 0.65) / 0.35));
    return { opacity: q, transform: [{ translateY: (1 - q) * 10 }] };
  });
  const contentStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, y.get() / T));
    return {
      opacity: fade.get(),
      transform: [{ translateY: overlap * p + (1 - fade.get()) * 8 }],
    };
  });
  const pinnedStyle = useAnimatedStyle(() => ({
    opacity: y.get() >= T - 0.5 ? 1 : 0,
  }));

  const skyImage = (
    <Image
      source={skies[sky]}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      contentPosition={{ left: "50%", top: skyFocusY }}
    />
  );

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
      >
        <View style={[styles.hero, fallback, { height: heroHeight }]}>
          {skyImage}
          <Animated.View style={[StyleSheet.absoluteFill, heroStyle]}>
            {hero}
          </Animated.View>
          <TouchGate
            y={y}
            from={T * 0.825}
            style={[styles.slim, slimStyle]}
          >
            {slim}
          </TouchGate>
        </View>
        <Animated.View
          style={[{ marginTop: overlap ? -overlap : gap }, contentStyle]}
        >
          {children}
        </Animated.View>
      </Animated.ScrollView>

      {/* Pinned strip: the bottom 108pt of the header, shown once stuck. */}
      <TouchGate
        y={y}
        from={T - 0.5}
        style={[styles.pinned, pinnedStyle]}
      >
        <View style={[styles.pinnedClip, fallback]}>
          <View style={[styles.pinnedInner, { height: heroHeight, top: -T }]}>
            {skyImage}
            <View style={styles.slim}>{slim}</View>
          </View>
        </View>
      </TouchGate>
      {overlay}
    </View>
  );
}

/**
 * Animated.View that only takes touches once `y` reaches `from` (a plain number: a worklet function passed in as a
 * prop went stale after a re-render on Android, leaving touches on the wrong layer). It keeps
 * its own React state so the screen (and its scroll handler) never re-renders
 * while scrolling — re-rendering detached the handler on Android.
 */
function TouchGate({
  y,
  from,
  style,
  children,
}: {
  y: SharedValue<number>;
  from: number;
  style: ComponentProps<typeof Animated.View>["style"];
  children: ReactNode;
}) {
  const [on, setOn] = useState(false);
  useAnimatedReaction(
    () => y.get() >= from,
    (now, prev) => {
      if (now !== prev) scheduleOnRN(setOn, now);
    },
  );
  return (
    <Animated.View style={style} pointerEvents={on ? "box-none" : "none"}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  hero: {
    overflow: "hidden",
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    backgroundColor: colors.skyFallback,
  },
  slim: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 56,
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pinned: {
    position: "absolute",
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
    overflow: "hidden",
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    backgroundColor: colors.skyFallback,
  },
  pinnedInner: { position: "absolute", left: 0, right: 0 },
});
