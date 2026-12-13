import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Tap } from '@/components/Tap';
import { colors, radii, sizes } from '@/theme';

const TRAVEL = sizes.switchW - sizes.switchKnob - 6;

/** On/off switch (Profile, §6.11): black when on, grey when off; the knob slides in 150 ms. */
export function Switch({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const reduced = useReducedMotion();
  const x = useSharedValue(value ? TRAVEL : 0);
  useEffect(() => {
    x.set(reduced ? (value ? TRAVEL : 0) : withTiming(value ? TRAVEL : 0, { duration: 150 }));
  }, [value, reduced, x]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <Tap
      feedback="none"
      haptic="selection"
      role="switch"
      aria-checked={value}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      hitSlop={6}
      style={[styles.track, value && styles.on]}>
      <Animated.View style={[styles.knob, knob]} />
    </Tap>
  );
}

const styles = StyleSheet.create({
  track: { width: sizes.switchW, height: sizes.switchH, borderRadius: radii.pill, backgroundColor: colors.line2Stronger, padding: 3 },
  on: { backgroundColor: colors.ink },
  knob: { width: sizes.switchKnob, height: sizes.switchKnob, borderRadius: radii.pill, backgroundColor: colors.white },
});
