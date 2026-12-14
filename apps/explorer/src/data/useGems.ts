import { useEffect, useState } from 'react';
import type { Fetchers } from './fetchers';
import { loadGemSource } from './gemBundle';
import type { GemSource } from './gemBundle';

export interface GemsState {
  source: GemSource | null;
  error: string | null;
}

/** Loads the gem extractor's output once, when `enabled` (the tooltips sheet waits until its gem list is opened). */
export function useGems(base: string, fetchers: Fetchers, enabled = true): GemsState {
  const [state, setState] = useState<GemsState>({ source: null, error: null });

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let live = true;

    loadGemSource(base, fetchers).then(
      (source) => live && setState({ source, error: null }),
      (error: unknown) => live && setState({ source: null, error: String(error) }),
    );

    return () => {
      live = false;
    };
  }, [base, fetchers, enabled]);

  return state;
}
