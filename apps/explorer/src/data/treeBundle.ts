import type { CatalogClass, TreeData } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import type { AtlasFrameMap } from '@poe2-toolkit/tree-scene';
import { spriteManifest } from '@poe2-toolkit/tree-scene';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';

/** The tree at the two stages the data passes through before a scene is built. */
export interface TreeSource {
  /** Patch the extract came from, written by scripts/extract-tree.mjs. */
  patch: string;
  /** tree-extractor's data.json, untouched. */
  raw: GggTreeJson;
  /** The same tree after tree-core's GGG adapter. */
  data: TreeData;
  /** tree-extractor's classes.json, untouched: the playable classes and their ascendancies. */
  classes: CatalogClass[];
}

/** The atlases tree-extractor writes, each as `<name>.png` plus its `<name>.json` frame map. */
export const ATLAS_NAMES = ['skills', 'frame', 'mastery-effect-active', 'jewel-radius', 'quest-rewards'] as const;

export async function loadTreeSource(base: string, fetchers: Fetchers): Promise<TreeSource> {
  const [meta, raw, classes] = await Promise.all([
    fetchers.json(`${base}/meta.json`),
    fetchers.json(`${base}/data.json`),
    fetchers.json(`${base}/classes.json`),
  ]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('meta.json has no patch');
  }

  if (!isRecord(raw) || !isRecord(raw.nodes)) {
    throw new Error('data.json has no nodes');
  }

  if (!Array.isArray(classes)) {
    throw new Error('classes.json is not a list');
  }

  const tree = raw as unknown as GggTreeJson;

  return { patch: meta.patch, raw: tree, data: normalizeGggTree(tree, meta.patch), classes: classes as CatalogClass[] };
}

/** Where an atlas tree-extractor packed (`assets/<name>.png`) is served from. */
export function atlasUrl(base: string): (atlas: string) => string {
  return (atlas) => `${base}/assets/${atlas}.png`;
}

/** Where a hub image, named in tree-extractor's `centre/`, is served from. */
export function centreArtUrl(base: string): (name: string) => string {
  return (name) => `${base}/centre/${name}.png`;
}

export function loadTreeResources(base: string, fetchers: Fetchers): Promise<RenderResources> {
  return loadAtlases(ATLAS_NAMES, `${base}/assets`, fetchers);
}

/** The atlases `names` of a folder, each a PNG with its frame map, as one set of resources. */
export async function loadAtlases(names: readonly string[], folder: string, fetchers: Fetchers): Promise<RenderResources> {
  const atlases = await Promise.all(
    names.map(async (name) => {
      const [map, image] = await Promise.all([fetchers.json(`${folder}/${name}.json`), fetchers.image(`${folder}/${name}.png`)]);

      if (!isRecord(map) || !isRecord(map.frames)) {
        throw new Error(`${name}.json is not a frame map`);
      }

      return { name, map: map as unknown as AtlasFrameMap, image };
    }),
  );

  return {
    manifest: spriteManifest(Object.fromEntries(atlases.map(({ name, map }) => [name, map]))),
    atlases: Object.fromEntries(atlases.map(({ name, image }) => [name, image])),
  };
}
