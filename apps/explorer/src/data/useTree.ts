import type { RenderResources } from '@poe2-toolkit/tree-react';
import { useEffect, useState } from 'react';
import type { Fetchers } from './fetchers';
import { loadTreeResources, loadTreeSource } from './treeBundle';
import type { TreeSource } from './treeBundle';

export interface TreeState {
  source: TreeSource | null;
  /** Null until the atlases arrive, and for good if they fail: the tree then draws as vectors. */
  resources: RenderResources | null;
  error: string | null;
}

/**
 * Loads the tree data first and the atlases beside it, since they are the heavy half. A sheet that draws no tree passes
 * `atlases: false` and skips them.
 */
export function useTree(base: string, fetchers: Fetchers, { atlases = true }: { atlases?: boolean } = {}): TreeState {
  const [state, setState] = useState<TreeState>({ source: null, resources: null, error: null });

  useEffect(() => {
    let live = true;

    loadTreeSource(base, fetchers).then(
      (source) => live && setState((prev) => ({ ...prev, source })),
      (error: unknown) => live && setState((prev) => ({ ...prev, error: String(error) })),
    );

    if (atlases) {
      loadTreeResources(base, fetchers).then(
        (resources) => live && setState((prev) => ({ ...prev, resources })),
        () => undefined,
      );
    }

    return () => {
      live = false;
    };
  }, [base, fetchers, atlases]);

  return state;
}
