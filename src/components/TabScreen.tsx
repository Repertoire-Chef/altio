import { useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useHideNavOnScroll, useNavHidden } from '@/components/NavPill/navVisibility';
import { colors, durations, easings, spacing } from '@/theme';

/**
 * Scrolling container for a tab: leaves room for the nav pill, hides the pill
 * on scroll, and fades content up each time the tab is focused (§7.4).
 */
export function TabScreen({ children }: { children: ReactNode }) {
  const onScroll = useHideNavOnScroll();
  const progress = useSharedValue(0);
  const navHidden = useNavHidden();

  useFocusEffect(
    useCallback(() => {
      // Coming back to a screen always shows the nav pill again.
      navHidden?.set(0);
      progress.set(0);
      progress.set(withTiming(1, { duration: durations.fadeUp, easing: easings.standard }));
    }, [progress, navHidden]),
  );

  const fadeUp = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * 8 }],
  }));

  return (
    <Animated.ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      onScroll={onScroll}
      scrollEventThrottle={16}
      showsVerticalScrollIndicator={false}>
      <Animated.View style={fadeUp}>{children}</Animated.View>
    </Animated.ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.paper },
  content: { paddingBottom: spacing.navClearance },
});
