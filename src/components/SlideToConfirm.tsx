import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icons/Icon';
import { colors, radii, sizes, type } from '@/theme';

const INSET = 6;
const DONE_AT = 0.9;

/**
 * Black track with a white knob (DESIGN.md §6.3). Drag fully right to confirm;
 * released early it springs back. Screen readers get a plain button action.
 */
export function SlideToConfirm({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [width, setWidth] = useState(0);
  const max = Math.max(1, width - sizes.knob - INSET * 2);
  const x = useSharedValue(0);
  const done = useSharedValue(false);

  // Coming back to the screen (e.g. "Try again") puts the knob back at the start.
  useFocusEffect(
    useCallback(() => {
      done.set(false);
      x.set(0);
    }, [done, x]),
  );

  const confirm = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onConfirm();
  };

  const pan = Gesture.Pan()
    .onChange((e) => {
      if (done.get()) return;
      x.set(Math.min(max, Math.max(0, x.get() + e.changeX)));
    })
    .onEnd(() => {
      if (done.get()) return;
      if (x.get() >= max * DONE_AT) {
        done.set(true);
        x.set(withTiming(max, { duration: 120 }));
        scheduleOnRN(confirm);
      } else {
        x.set(withSpring(0, { damping: 18, stiffness: 220 }));
      }
    });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const text = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, x.get() / (max * 0.6)) }));

  return (
    <View
      role="button"
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={() => {
        AccessibilityInfo.announceForAccessibility(label);
        confirm();
      }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.track}>
      <Animated.Text style={[type.button, styles.text, text]}>{label}</Animated.Text>
      <GestureDetector gesture={pan}>
        <Animated.View hitSlop={8} style={[styles.knob, knob]}>
          <Icon name="arrowRight" size={22} strokeWidth={2} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: sizes.slide,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { color: colors.white },
  knob: {
    position: 'absolute',
    left: INSET,
    top: INSET,
    width: sizes.knob,
    height: sizes.knob,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

