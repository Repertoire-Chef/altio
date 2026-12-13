import { useEffect, useState, type ReactNode } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useEdgePadding } from '@/hooks/useEdgePadding';
import { colors, durations, easings, radii, spacing } from '@/theme';

/**
 * Sheet that slides up over a dark scrim (DESIGN.md §7.4). Tap the scrim to close. `confirm`: the paper-coloured
 * ask-once sheet with a grab handle (Pause / Stop Auto invest, §6.9).
 */
export function BottomSheet({
  open,
  onClose,
  label,
  variant = 'default',
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  variant?: 'default' | 'confirm';
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(open);
  const [height, setHeight] = useState(800);
  const t = useSharedValue(0);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);

  if (open && !mounted) setMounted(true);

  useEffect(() => {
    const timing = { duration: durations.sheet, easing: easings.standard };
    if (open) t.set(withTiming(1, timing));
    else
      t.set(
        withTiming(0, timing, (done) => {
          if (done) scheduleOnRN(setMounted, false);
        }),
      );
  }, [open, t]);

  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [open, onClose]);

  const scrim = useAnimatedStyle(() => ({ opacity: t.get() }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.get()) * height }] }));

  if (!mounted) return null;
  return (
    <Modal transparent visible statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={onClose} />
      </Animated.View>
      <Animated.View
        role="dialog"
        aria-label={label}
        onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
        style={[styles.sheet, variant === 'confirm' && styles.confirm, sheet]}>
        <View style={[{ paddingBottom }, variant === 'confirm' && styles.confirmBody]}>
          {variant === 'confirm' ? <View style={styles.grab} /> : null}
          {children}
        </View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: colors.scrimSheet },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.sheetTop,
    borderTopRightRadius: radii.sheetTop,
    paddingTop: 24,
    paddingHorizontal: spacing.screenX,
  },
  confirm: { backgroundColor: colors.paper, paddingTop: 12 },
  confirmBody: { gap: 18 },
  grab: { width: 40, height: 5, borderRadius: radii.pill, backgroundColor: colors.outline, alignSelf: 'center' },
});
