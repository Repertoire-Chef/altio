import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { colors, easings, radii, shadows, sizes, type } from '@/theme';

/** idle = typing · checking = wave · wrong = orange + shake · right = boxes fill black (DESIGN.md §7.5). */
export type CodeState = 'idle' | 'checking' | 'wrong' | 'right';

type Props = { value: string; onChange: (code: string) => void; state?: CodeState; length?: number };

/**
 * Six digit boxes backed by one hidden TextInput, so paste and the OS
 * one-time-code autofill fill every box at once (Code.dc.html, Login-Code-Verify*.dc.html).
 */
export function CodeInput({ value, onChange, state = 'idle', length = 6 }: Props) {
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);
  const editable = state === 'idle';
  const reduced = useReducedMotion();

  // Wrong code: the row shakes (0.45s).
  const shake = useSharedValue(0);
  useEffect(() => {
    if (state !== 'wrong' || reduced) return;
    const step = (x: number) => withTiming(x, { duration: 90, easing: easings.easeInOut });
    shake.set(withSequence(step(-8), step(7), step(-4), step(2), step(0)));
  }, [state, reduced, shake]);
  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  // Back to typing (boxes cleared after a wrong code): put the cursor back.
  useEffect(() => {
    if (editable) input.current?.focus();
  }, [editable]);

  return (
    <Pressable onPress={() => editable && input.current?.focus()} accessible={false}>
      <Animated.View style={[styles.row, rowStyle]}>
        {Array.from({ length }, (_, i) => (
          <DigitBox
            key={i}
            index={i}
            digit={value[i] ?? ''}
            active={focused && editable && i === active}
            state={state}
            reduced={reduced}
          />
        ))}
      </Animated.View>
      <TextInput
        ref={input}
        value={value}
        // Ignore typing unless idle. Not `editable={false}`: on Android that drops focus and closes
        // the keyboard, which makes the whole screen jump down.
        onChangeText={(t) => editable && onChange(t.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus
        caretHidden
        accessibilityLabel="Verification code"
        style={styles.hidden}
      />
    </Pressable>
  );
}

function DigitBox({
  index,
  digit,
  active,
  state,
  reduced,
}: {
  index: number;
  digit: string;
  active: boolean;
  state: CodeState;
  reduced: boolean;
}) {
  // Wave while checking: up 6pt and back, 1.2s loop, 0.1s stagger.
  const lift = useSharedValue(0);
  useEffect(() => {
    if (state === 'checking' && !reduced) {
      const half = { duration: 600, easing: easings.easeInOut };
      lift.set(withDelay(index * 100, withRepeat(withSequence(withTiming(-6, half), withTiming(0, half)), -1)));
    } else {
      cancelAnimation(lift);
      lift.set(withTiming(0, { duration: 200 }));
    }
  }, [state, reduced, index, lift]);

  // Right code: fill black one box after another (0.07s stagger).
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(state === 'right' ? withDelay(index * 70, withTiming(1, { duration: 300 })) : 0);
  }, [state, index, fill]);

  const wrong = state === 'wrong';
  const border = wrong ? colors.error : digit || active ? colors.ink : colors.line2Stronger;
  const ink = wrong ? colors.error : colors.ink;

  const boxStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: lift.get() }],
    backgroundColor: interpolateColor(fill.get(), [0, 1], [colors.card, colors.ink]),
    borderColor: fill.get() > 0 ? colors.ink : border,
  }));
  const textStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fill.get(), [0, 1], [ink, colors.white]),
  }));

  return (
    <Animated.View aria-label={`Digit ${index + 1}`} style={[styles.box, active && styles.focusRing, boxStyle]}>
      <Animated.Text style={[type.digit, textStyle]}>{digit}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  box: {
    width: sizes.digitW,
    height: sizes.digitH,
    borderRadius: radii.digit,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusRing: { boxShadow: shadows.focusRing },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
