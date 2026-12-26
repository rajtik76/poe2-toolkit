import type { TreeNode } from '@poe2-toolkit/tree-core';
import type { Fetchers } from './fetchers';
import { loadTreeSource } from './treeBundle';
import { useSource } from './useSource';
import type { SourceState } from './useSource';

/** The tree's nodes by skill id, what names the notable an amulet is instilled with. */
export type PassivesState = SourceState<Readonly<Record<number, TreeNode>>>;

const loadPassives = async (base: string, fetchers: Fetchers) => (await loadTreeSource(base, fetchers)).data.nodes;

/** The passives from tree-extractor's data, once `wanted`: an amulet is shown. */
export function usePassives(base: string, fetchers: Fetchers, wanted: boolean): PassivesState {
  return useSource(loadPassives, base, fetchers, wanted);
}
