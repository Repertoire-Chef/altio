import * as Haptics from 'expo-haptics';

/**
 * The app's haptics vocabulary (DESIGN.md §7.6). Use these names, not expo-haptics directly.
 * light: buttons, nav tabs, keypad keys · selection: picking a day/option ·
 * firm: slide-to-confirm reaching the end · success / warning: result moments.
 */
export const haptic = {
  light: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  selection: () => void Haptics.selectionAsync(),
  firm: () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  success: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
};
export type HapticName = keyof typeof haptic;
