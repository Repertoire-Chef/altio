import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

/** Refetch a query when the screen comes back into focus (not on the first focus, which already fetches). */
export function useRefreshOnFocus(refetch: () => unknown) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      refetch();
    }, [refetch]),
  );
}
