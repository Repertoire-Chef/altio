import { createContext, useContext, type ReactNode } from 'react';
import { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { nav } from '@/theme';

/** 1 = nav pill hidden, 0 = shown. Shared by the pill and every tab screen. */
const NavHiddenContext = createContext<SharedValue<number> | null>(null);

export function NavVisibilityProvider({ children }: { children: ReactNode }) {
  const hidden = useSharedValue(0);
  return <NavHiddenContext.Provider value={hidden}>{children}</NavHiddenContext.Provider>;
}

export function useNavHidden() {
  const hidden = useContext(NavHiddenContext);
  if (!hidden) throw new Error('useNavHidden must be used inside NavVisibilityProvider');
  return hidden;
}

/**
 * Scroll handler for tab screens (DESIGN.md §7.2): hide the pill when scrolling
 * down more than 6pt past y=80, show it on any upward move of more than 6pt.
 */
export function useHideNavOnScroll() {
  const hidden = useNavHidden();
  const lastY = useSharedValue(0);

  return useAnimatedScrollHandler({
    onScroll: (event) => {
      const y = event.contentOffset.y;
      const dy = y - lastY.get();
      if (Math.abs(dy) < nav.hideThreshold) return;
      lastY.set(y);
      hidden.set(dy > 0 && y > nav.hideAfterY ? 1 : 0);
    },
  });
}
