import type { Fetchers } from './fetchers';
import { loadItemSource } from './itemBundle';
import type { ItemSource } from './itemBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

export type ItemsState = SourceState<ItemSource>;

/** Loads the item and mod extractors' output once, when `enabled` (the tooltips sheet waits until its item list is opened). */
export function useItems(base: string, fetchers: Fetchers, enabled = true): ItemsState {
  return useSource(loadItemSource, base, fetchers, enabled);
}
