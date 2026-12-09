import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, type IconName } from '@/components/icons/Icon';
import { colors, durations, easings, radii, type } from '@/theme';

/** Black pill that drops in from the top (DESIGN.md §7.4). Mount to show. */
export function Toast({ message, top, icon = 'check' }: { message: string; top: number; icon?: IconName }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: durations.fadeUp, easing: easings.standard }));
  }, [t]);
  const style = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * -12 }] }));

  return (
    <View pointerEvents="none" style={[styles.wrap, { top }]}>
      <Animated.View role="status" aria-live="polite" style={[styles.toast, style]}>
        <Icon name={icon} size={18} strokeWidth={2.2} color={colors.white} />
        <Text style={[type.toast, { color: colors.white }]}>{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 8 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
});

/** Shows an error toast for a few seconds: `const [toast, showError] = useErrorToast(top)`. */
export function useErrorToast(top: number) {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 3500);
    return () => clearTimeout(t);
  }, [message]);
  const node = message ? <Toast key={message} message={message} top={top} icon="alertCircle" /> : null;
  return [node, setMessage] as const;
}
