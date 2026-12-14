import { useEffect, useState } from 'react';
import type { Fetchers } from './fetchers';
import { loadTooltipSource } from './tooltipBundle';
import type { TooltipSource } from './tooltipBundle';

export interface TooltipState {
  source: TooltipSource | null;
  error: string | null;
}

/** Loads the tooltip data under `base`; the tree sheet draws its plain stat lines until it arrives, or if it fails. */
export function useTooltips(base: string, fetchers: Fetchers): TooltipState {
  const [state, setState] = useState<TooltipState>({ source: null, error: null });

  useEffect(() => {
    let live = true;

    loadTooltipSource(base, fetchers).then(
      (source) => live && setState({ source, error: null }),
      (error: unknown) => live && setState({ source: null, error: String(error) }),
    );

    return () => {
      live = false;
    };
  }, [base, fetchers]);

  return state;
}
