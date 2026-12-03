import { useCallback, useSyncExternalStore } from 'react';

/** Phone layout (#45): below this width the app switches to its own mobile layout. */
export const MOBILE_QUERY = '(max-width: 640px)';

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia?.(query);
      mq?.addEventListener?.('change', cb);
      return () => mq?.removeEventListener?.('change', cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query)?.matches ?? false,
    () => false,
  );
}

export const useIsMobile = () => useMediaQuery(MOBILE_QUERY);
