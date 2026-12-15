import { useEffect, useState } from 'react';
import type { Fetchers } from './fetchers';

export interface SourceState<T> {
  source: T | null;
  error: string | null;
}

/**
 * Loads one extractor's output once, when `enabled` (the tooltips sheet waits until a list is opened). `load` must be
 * a stable function, a module's loader.
 */
export function useSource<T>(load: (base: string, fetchers: Fetchers) => Promise<T>, base: string, fetchers: Fetchers, enabled = true): SourceState<T> {
  const [state, setState] = useState<SourceState<T>>({ source: null, error: null });

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let live = true;

    load(base, fetchers).then(
      (source) => live && setState({ source, error: null }),
      (error: unknown) => live && setState({ source: null, error: String(error) }),
    );

    return () => {
      live = false;
    };
  }, [load, base, fetchers, enabled]);

  return state;
}
