import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '@/theme';

/**
 * Bottom buttons and the nav pill sit 30pt above the bottom edge (DESIGN.md §2),
 * which already clears the iPhone home indicator (34pt) and Android gesture bar.
 * Only when a taller system bar is present (Android 3-button nav) do we lift
 * them above it.
 */
export function useBottomOffset() {
  const { bottom } = useSafeAreaInsets();
  return bottom > 34 ? bottom + 8 : spacing.bottom;
}
