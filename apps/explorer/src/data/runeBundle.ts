import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';

/** rune-extractor's output, as `extract-data.mjs` writes it under `runes/`. */
export interface RuneSource {
  /** Patch the extract came from. */
  patch: string;
  /** runes.json, untouched: every augment (rune, soul core, idol) by its name. */
  runes: RuneData;
}

export async function loadRuneSource(base: string, fetchers: Fetchers): Promise<RuneSource> {
  const [meta, runes] = await Promise.all([fetchers.json(`${base}/meta.json`), fetchers.json(`${base}/runes.json`)]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('runes meta.json has no patch');
  }

  if (!isRecord(runes)) {
    throw new Error('runes.json is not an object');
  }

  return { patch: meta.patch, runes: runes as RuneData };
}
