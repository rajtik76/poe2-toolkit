import { useCallback, useSyncExternalStore } from 'react';

/** Whether a media query holds, followed as the window changes, so what a component draws switches with the stylesheet. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (changed: () => void) => {
      const media = window.matchMedia(query);

      media.addEventListener('change', changed);

      return () => media.removeEventListener('change', changed);
    },
    [query],
  );

  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}
