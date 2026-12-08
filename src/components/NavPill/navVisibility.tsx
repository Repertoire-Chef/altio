import { createContext, useContext, type ReactNode } from 'react';
import { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { nav } from '@/theme';

/** 1 = nav pill hidden, 0 = shown. Shared by the pill and every tab screen. */
const NavHiddenContext = createContext<SharedValue<number> | null>(null);

export function NavVisibilityProvider({ children }: { children: ReactNode }) {
  const hidden = useSharedValue(0);
  return <NavHiddenContext.Provider value={hidden}>{children}</NavHiddenContext.Provider>;
}

/** The pill's hidden flag, or null on screens outside the tabs (no pill). */
export function useNavHidden() {
  return useContext(NavHiddenContext);
}

/**
 * Hide-on-scroll rule (DESIGN.md §7.2) as a worklet: hide when scrolling down
 * more than 6pt past y=80, show on any upward move of more than 6pt.
 */
export function updateNavOnScroll(y: number, lastY: SharedValue<number>, hidden: SharedValue<number> | null) {
  'worklet';
  const dy = y - lastY.get();
  if (Math.abs(dy) < nav.hideThreshold) return;
  lastY.set(y);
  hidden?.set(dy > 0 && y > nav.hideAfterY ? 1 : 0);
}

/** Scroll handler for tab screens that only need hide-on-scroll. */
export function useHideNavOnScroll() {
  const hidden = useNavHidden();
  const lastY = useSharedValue(0);
  return useAnimatedScrollHandler({
    onScroll: (event) => updateNavOnScroll(event.contentOffset.y, lastY, hidden),
  });
}
