import type { Fetchers } from './fetchers';
import { loadTooltipSource } from './tooltipBundle';
import type { TooltipSource } from './tooltipBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type TooltipState = SourceState<TooltipSource>;

/** Loads the tooltip data under `base`; the tree sheet draws its plain stat lines until it arrives, or if it fails. */
export function useTooltips(base: string, fetchers: Fetchers): TooltipState {
  return useSource(loadTooltipSource, base, fetchers);
}
