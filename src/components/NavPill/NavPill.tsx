import * as Haptics from 'expo-haptics';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useBottomOffset } from '@/hooks/useBottomOffset';
import { colors, durations, easings, nav, radii, shadows, type } from '@/theme';

import { ExploreIcon, FundsIcon, HomeIcon, PortfolioIcon, TradeIcon } from './icons';
import { useNavHidden } from './navVisibility';

type TabConfig = { label: string; Icon: ComponentType<{ color: string }>; fallbackWidth: number };

/** Route name → tab. Fallback label widths are the design's measured widths. */
const TABS: Record<string, TabConfig> = {
  index: { label: 'Home', Icon: HomeIcon, fallbackWidth: 42 },
  explore: { label: 'Explore', Icon: ExploreIcon, fallbackWidth: 54 },
  trade: { label: 'Trade', Icon: TradeIcon, fallbackWidth: 40 },
  funds: { label: 'Funds', Icon: FundsIcon, fallbackWidth: 40 },
  portfolio: { label: 'Portfolio', Icon: PortfolioIcon, fallbackWidth: 66 },
};

/** Active tab = 16 + icon 22 + 8 + label + 16. Inactive = 48. */
const activeExtra = nav.tabPadActive * 2 + nav.icon + nav.iconGap - nav.tab; // 14
const tabWidth = (active: boolean, labelWidth: number) =>
  active ? nav.tab + activeExtra + labelWidth : nav.tab;

/** Highlight edges for the active tab, in pt from the pill's left edge. */
function highlightEdges(index: number, labelWidths: number[]) {
  const left = nav.padding + index * (tabWidth(false, 0) + nav.gap);
  return { left, right: left + tabWidth(true, labelWidths[index] ?? 0) };
}

/**
 * Floating black nav pill (DESIGN.md §7.2): "Stretch" highlight, opening
 * labels, icon bounce, light haptic and hide-on-scroll.
 * Reanimated's default ReduceMotion.System makes every animation jump to its
 * end state when the OS "Reduce motion" setting is on.
 */
export function NavPill({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const maybeHidden = useNavHidden();
  if (!maybeHidden) throw new Error('NavPill must be inside NavVisibilityProvider');
  const hidden = maybeHidden;
  const bottom = useBottomOffset();
  const routes = state.routes.filter((r) => TABS[r.name]);
  const activeIndex = routes.findIndex((r) => r.key === state.routes[state.index]?.key);

  // Label widths are measured on device so the highlight fits real text.
  const [labelWidths, setLabelWidths] = useState(() => routes.map((r) => TABS[r.name].fallbackWidth));

  const initial = highlightEdges(activeIndex, labelWidths);
  const indLeft = useSharedValue(initial.left);
  const indRight = useSharedValue(initial.right);
  const prevIndex = useRef(activeIndex);

  useEffect(() => {
    const target = highlightEdges(activeIndex, labelWidths);
    const from = prevIndex.current;
    prevIndex.current = activeIndex;
    hidden.set(0);
    if (from === activeIndex) {
      // Only the label measurement changed: snap.
      indLeft.set(target.left);
      indRight.set(target.right);
      return;
    }
    // Leading edge moves first; trailing edge follows 0.12s later.
    const movingRight = activeIndex > from;
    const timing = { duration: durations.stretch, easing: easings.stretch };
    indLeft.set(withDelay(movingRight ? durations.stretchLag : 0, withTiming(target.left, timing)));
    indRight.set(withDelay(movingRight ? 0 : durations.stretchLag, withTiming(target.right, timing)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, labelWidths]);

  const indicatorStyle = useAnimatedStyle(() => ({
    left: indLeft.get(),
    width: Math.max(0, indRight.get() - indLeft.get()),
  }));

  const pillStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: withTiming(hidden.get() * nav.hideOffset, {
          duration: durations.navHide,
          easing: easings.standard,
        }),
      },
    ],
  }));

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      {/* Invisible copies of the labels, used only to measure their width. */}
      <View style={styles.measure} pointerEvents="none" aria-hidden>
        {routes.map((r, i) => (
          <Text
            key={r.key}
            style={type.navLabel}
            numberOfLines={1}
            onLayout={(e) => {
              const w = Math.ceil(e.nativeEvent.layout.width);
              setLabelWidths((prev) => (prev[i] === w ? prev : prev.map((p, j) => (j === i ? w : p))));
            }}>
            {TABS[r.name].label}
          </Text>
        ))}
      </View>

      <Animated.View role="tablist" style={[styles.pill, pillStyle]}>
        <Animated.View style={[styles.indicator, indicatorStyle]} />
        {routes.map((route, i) => {
          const focused = i === activeIndex;
          const options = descriptors[route.key]?.options;
          return (
            <NavTab
              key={route.key}
              tab={TABS[route.name]}
              labelWidth={labelWidths[i] ?? 0}
              focused={focused}
              testID={options?.tabBarButtonTestID}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                hidden.set(0);
                if (!focused && !event.defaultPrevented) {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  navigateToTab(route.key);
                }
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
            />
          );
        })}
      </Animated.View>
    </View>
  );
}

type NavTabProps = {
  tab: TabConfig;
  labelWidth: number;
  focused: boolean;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
};

function NavTab({ tab, labelWidth, focused, testID, onPress, onLongPress }: NavTabProps) {
  const open = useSharedValue(focused ? 1 : 0); // label + padding, springy
  const fade = useSharedValue(focused ? 1 : 0); // label opacity
  const tint = useSharedValue(focused ? 1 : 0); // grey → ink
  const scale = useSharedValue(1);
  const mounted = useRef(false);

  useEffect(() => {
    const to = focused ? 1 : 0;
    open.set(withTiming(to, { duration: durations.label, easing: easings.stretch }));
    fade.set(withTiming(to, { duration: durations.labelFade, easing: easings.css }));
    tint.set(withTiming(to, { duration: durations.tabColor, easing: easings.css }));
    if (focused && mounted.current) {
      const ease = { easing: easings.bounce };
      scale.set(
        withSequence(
          withTiming(0.7, { duration: 0 }),
          withTiming(1.12, { duration: durations.bounce * 0.6, ...ease }),
          withTiming(1, { duration: durations.bounce * 0.4, ...ease }),
        ),
      );
    }
    mounted.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  const tabStyle = useAnimatedStyle(() => {
    const o = Math.max(0, open.get());
    return {
      width: Math.max(nav.tab, nav.tab + o * (activeExtra + labelWidth)),
      paddingLeft: nav.tabPadInactive + o * (nav.tabPadActive - nav.tabPadInactive),
    };
  });
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const activeIconStyle = useAnimatedStyle(() => ({ opacity: tint.get() }));
  const labelStyle = useAnimatedStyle(() => {
    const o = Math.max(0, open.get());
    return { width: o * labelWidth, marginLeft: o * nav.iconGap, opacity: fade.get() };
  });
  const labelTextStyle = useAnimatedStyle(() => ({
    color: interpolateColor(tint.get(), [0, 1], [colors.ink5, colors.ink]),
  }));

  return (
    <Pressable
      role="tab"
      aria-selected={focused}
      accessibilityLabel={tab.label}
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={{ top: 8, bottom: 8 }}>
      <Animated.View style={[styles.tab, tabStyle]}>
        <Animated.View style={iconStyle}>
          <tab.Icon color={colors.ink5} />
          <Animated.View style={[StyleSheet.absoluteFill, activeIconStyle]}>
            <tab.Icon color={colors.ink} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.labelClip, labelStyle]}>
          <Animated.Text style={[type.navLabel, styles.labelText, labelTextStyle]} numberOfLines={1}>
            {tab.label}
          </Animated.Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  measure: {
    position: 'absolute',
    opacity: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    top: -1000,
  },
  pill: {
    height: nav.height,
    padding: nav.padding,
    gap: nav.gap,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    boxShadow: shadows.navPill,
  },
  indicator: {
    position: 'absolute',
    top: nav.padding,
    height: nav.tab,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
  },
  tab: {
    height: nav.tab,
    borderRadius: radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  labelClip: {
    overflow: 'hidden',
  },
  labelText: {
    // Wide enough never to wrap while the clip animates.
    width: 200,
  },
});
