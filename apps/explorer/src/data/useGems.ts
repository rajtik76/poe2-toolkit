import { useEffect, useState } from 'react';
import type { Fetchers } from './fetchers';
import { loadGemSource } from './gemBundle';
import type { GemSource } from './gemBundle';

export interface GemsState {
  source: GemSource | null;
  error: string | null;
}

/** Loads the gem extractor's output once. */
export function useGems(base: string, fetchers: Fetchers): GemsState {
  const [state, setState] = useState<GemsState>({ source: null, error: null });

  useEffect(() => {
    let live = true;

    loadGemSource(base, fetchers).then(
      (source) => live && setState({ source, error: null }),
      (error: unknown) => live && setState({ source: null, error: String(error) }),
    );

    return () => {
      live = false;
    };
  }, [base, fetchers]);

  return state;
}
