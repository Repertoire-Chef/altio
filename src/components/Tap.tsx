import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { haptic as haptics, type HapticName } from '@/lib/haptics';
import { durations, easings } from '@/theme';

/** How a tappable thing reacts while pressed (DESIGN.md §7.6). */
export type Feedback = 'button' | 'card' | 'icon' | 'chip' | 'row' | 'key' | 'none';

const SCALE: Record<Feedback, number> = { button: 0.97, card: 0.98, icon: 0.94, chip: 0.95, row: 1, key: 1, none: 1 };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style' | 'children'> & {
  feedback?: Feedback;
  /** Played on press. Rows, cards, links and back play none. */
  haptic?: HapticName | 'none';
  style?: StyleProp<ViewStyle>;
  /** Extra style while the finger is down (background / border changes). */
  pressedStyle?: StyleProp<ViewStyle>;
  children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
};

/**
 * Every tappable element in the app goes through this: press-in 80ms, release springs back over
 * ~180ms with cubic-bezier(.3,1.4,.5,1), plus the element's pressed colour and haptic.
 * Scale is skipped when the OS "Reduce motion" setting is on.
 */
export function Tap({
  feedback = 'none',
  haptic = 'none',
  style,
  pressedStyle,
  children,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: Props) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const target = reduced ? 1 : SCALE[feedback];
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => {
        setPressed(true);
        if (target !== 1) scale.set(withTiming(target, { duration: durations.pressIn, easing: easings.easeOut }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        if (target !== 1) scale.set(withTiming(1, { duration: durations.pressOut, easing: easings.pop }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic !== 'none') haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, pressed && !disabled && pressedStyle, target !== 1 && anim]}>
      {typeof children === 'function' ? children({ pressed }) : children}
    </AnimatedPressable>
  );
}
