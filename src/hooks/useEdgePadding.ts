import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Screens in design/screens are drawn on a 390×844 iPhone frame and measure
 * padding from the screen edge (the iPhone status bar is ~47pt, the home
 * indicator ~34pt). Keep those values, but never let content slide under a
 * taller system bar.
 */
export function useEdgePadding(top: number, bottom: number) {
  const insets = useSafeAreaInsets();
  return {
    paddingTop: Math.max(top, insets.top + 12),
    paddingBottom: Math.max(bottom, insets.bottom + 8),
  };
}
