import type { TreeData } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { loadAtlases } from './treeBundle';

/** The Atlas tree at the two stages its data passes through before a scene is built. */
export interface AtlasSource {
  patch: string;
  /** tree-extractor's atlas-tree/data.json, untouched. */
  raw: GggTreeJson;
  /** The same tree after tree-core's adapter. */
  data: TreeData;
}

/** The atlases tree-extractor writes into `atlas-tree/`. */
export const ATLAS_TREE_ATLASES = ['skills', 'frame', 'ui', 'lines'] as const;

/** `base` is the tree's folder: the patch is the character tree's, extracted with it. */
export async function loadAtlasSource(base: string, fetchers: Fetchers): Promise<AtlasSource> {
  const [meta, raw] = await Promise.all([fetchers.json(`${base}/meta.json`), fetchers.json(`${base}/atlas-tree/data.json`)]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('meta.json has no patch');
  }

  if (!isRecord(raw) || !isRecord(raw.nodes) || !Array.isArray(raw.atlasTrees)) {
    throw new Error('atlas-tree/data.json has no Atlas trees');
  }

  const tree = raw as unknown as GggTreeJson;

  return { patch: meta.patch, raw: tree, data: normalizeGggTree(tree, meta.patch) };
}

/** Where an atlas of the Atlas tree is served from. */
export function atlasTreeAtlasUrl(base: string): (atlas: string) => string {
  return (atlas) => `${base}/atlas-tree/${atlas}.png`;
}

/** Where a tree's background is served from, or the stone behind them all (`tile`). */
export function atlasBackgroundUrl(base: string, name: string): string {
  return `${base}/atlas-tree/backgrounds/${name}.png`;
}

export function loadAtlasResources(base: string, fetchers: Fetchers): Promise<RenderResources> {
  return loadAtlases(ATLAS_TREE_ATLASES, `${base}/atlas-tree`, fetchers);
}
