import { useEffect, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '@/components/icons/Icon';
import { colors, durations, easings, radii, type } from '@/theme';

/** 18pt ring spinner for buttons (DESIGN.md §7.5). `light` sits on black buttons. */
export function Spinner({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const r = useSharedValue(0);
  useEffect(() => {
    r.set(withRepeat(withTiming(1, { duration: 800, easing: Easing.linear }), -1, false));
  }, [r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.get() * 360}deg` }] }));
  return (
    <Animated.View
      style={[
        styles.ring,
        tone === 'light'
          ? { borderColor: colors.spinnerTrackLight, borderTopColor: colors.white }
          : { borderColor: colors.spinnerTrackDark, borderTopColor: colors.ink },
        style,
      ]}
    />
  );
}

/** Tick that pops in: 0 → 1.08 → 1 over 0.5s. */
export function PopTick({ color, size = 18 }: { color: string; size?: number }) {
  const s = useSharedValue(0);
  useEffect(() => {
    s.set(
      withSequence(
        withTiming(1.08, { duration: 350, easing: easings.pop }),
        withTiming(1, { duration: 150, easing: easings.pop }),
      ),
    );
  }, [s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <Animated.View style={style}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M5 12.5l4.5 4.5L19 7.5" />
      </Svg>
    </Animated.View>
  );
}

/** Content that fades up 6pt when it appears (label swaps). Give it a `key` to replay. */
export function Swap({ children, style }: { children: ReactNode; style?: object }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withTiming(1, { duration: durations.swap, easing: easings.standard }));
  }, [t]);
  const anim = useAnimatedStyle(() => ({ opacity: t.get(), transform: [{ translateY: (1 - t.get()) * 6 }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** Dims to .35 and stops taps while `on` (DESIGN.md §7.5: anything that could start a second request). */
export function Dim({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const o = useSharedValue(on ? 0.35 : 1);
  useEffect(() => {
    o.set(withTiming(on ? 0.35 : 1, { duration: 300, easing: easings.css }));
  }, [on, o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.get() }));
  return (
    <Animated.View pointerEvents={on ? 'none' : 'auto'} aria-disabled={on} style={[style, anim]}>
      {children}
    </Animated.View>
  );
}

/**
 * Status note under/above sign-in buttons. soft = waiting (white), dark = error (black).
 * `icon` adds the alert icon on the left (Email screen); without it the text is centred (Welcome).
 */
export function Note({ text, tone, icon = false }: { text: string; tone: 'soft' | 'dark'; icon?: boolean }) {
  const fg = tone === 'dark' ? colors.paper : colors.ink2;
  return (
    <Swap key={text}>
      <View
        role="status"
        aria-live="polite"
        style={[
          styles.note,
          icon ? styles.noteIcon : styles.noteCentre,
          { backgroundColor: tone === 'dark' ? colors.ink : icon ? colors.card : colors.noteSoft },
        ]}>
        {icon ? (
          <View style={styles.noteGlyph}>
            <Icon name="alertCircle" size={18} color={fg} />
          </View>
        ) : null}
        <Text style={[type.small, styles.noteText, { color: fg, textAlign: icon ? 'left' : 'center' }]}>{text}</Text>
      </View>
    </Swap>
  );
}

const styles = StyleSheet.create({
  note: { borderRadius: 16, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  noteIcon: { paddingVertical: 12, paddingHorizontal: 14 },
  noteCentre: { paddingVertical: 12, paddingHorizontal: 16, justifyContent: 'center' },
  noteGlyph: { paddingTop: 1 },
  noteText: { flexShrink: 1, lineHeight: 19 },
  ring: { width: 18, height: 18, borderRadius: radii.pill, borderWidth: 2 },
});
