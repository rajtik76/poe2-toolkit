import type { Fetchers } from './fetchers';
import { loadPaperdollSource } from './paperdollBundle';
import type { PaperdollSource } from './paperdollBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type PaperdollState = SourceState<PaperdollSource>;

/** Loads the paper doll extractor's output once. */
export function usePaperdoll(base: string, fetchers: Fetchers): PaperdollState {
  return useSource(loadPaperdollSource, base, fetchers);
}
