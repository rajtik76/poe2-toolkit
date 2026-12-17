import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';

/** rune-extractor's output, as `extract-data.mjs` writes it under `runes/`. */
export interface RuneSource {
  /** Patch the extract came from. */
  patch: string;
  /** runes.json, untouched: every augment (rune, soul core, idol) by its name. */
  runes: RuneData;
  /** stat-descriptions.json, untouched: what writes a socketed augment's lines on an item, summed with the item's mods. */
  descriptions: StatDescriptions;
}

export async function loadRuneSource(base: string, fetchers: Fetchers): Promise<RuneSource> {
  const [meta, runes, descriptions] = await Promise.all([
    fetchers.json(`${base}/meta.json`),
    fetchers.json(`${base}/runes.json`),
    fetchers.json(`${base}/stat-descriptions.json`),
  ]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('runes meta.json has no patch');
  }

  if (!isRecord(runes)) {
    throw new Error('runes.json is not an object');
  }

  if (!isRecord(descriptions) || !Array.isArray(descriptions.blocks)) {
    throw new Error('runes stat-descriptions.json is not stat descriptions');
  }

  return { patch: meta.patch, runes: runes as RuneData, descriptions: descriptions as unknown as StatDescriptions };
}
