import type { Fetchers } from './fetchers';
import { loadGemSource } from './gemBundle';
import type { GemSource } from './gemBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type GemsState = SourceState<GemSource>;

/** Loads the gem extractor's output once, when `enabled` (the tooltips sheet waits until its gem list is opened). */
export function useGems(base: string, fetchers: Fetchers, enabled = true): GemsState {
  return useSource(loadGemSource, base, fetchers, enabled);
}
