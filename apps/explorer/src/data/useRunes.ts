import type { Fetchers } from './fetchers';
import { loadRuneSource } from './runeBundle';
import type { RuneSource } from './runeBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type RunesState = SourceState<RuneSource>;

/** Loads the rune extractor's output once, when `enabled` (the tooltips sheet waits until its augment list is opened). */
export function useRunes(base: string, fetchers: Fetchers, enabled = true): RunesState {
  return useSource(loadRuneSource, base, fetchers, enabled);
}
