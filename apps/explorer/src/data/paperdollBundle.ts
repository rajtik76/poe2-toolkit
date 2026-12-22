import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { DollLayout } from '@poe2-toolkit/paperdoll-scene';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { tooltipArtUrl } from './tooltipBundle';

/** paperdoll-extractor's output, as `extract-data.mjs` writes it under `paperdoll/`. */
export interface PaperdollSource {
  /** Patch the extract came from. */
  patch: string;
  /** paperdoll.json, untouched: the equipment panel. */
  layout: DollLayout;
}

/** Loads the panel, `base` being the data root that holds `paperdoll/`. */
export async function loadPaperdollSource(base: string, fetchers: Fetchers): Promise<PaperdollSource> {
  const [meta, layout] = await Promise.all([fetchers.json(`${base}/paperdoll/meta.json`), fetchers.json(`${base}/paperdoll/paperdoll.json`)]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('paperdoll meta.json has no patch');
  }

  if (!isRecord(layout) || !Array.isArray(layout.slots)) {
    throw new Error('paperdoll.json is not a panel');
  }

  return { patch: meta.patch, layout: layout as unknown as DollLayout };
}

/**
 * Where the paper doll's images are served: an augment's icon and socket art from rune-extractor's icons, an item's from
 * item-extractor's, the panel's own (its art, the socket ring) from paperdoll-extractor's.
 */
export function paperdollArtUrl(base: string, items: ItemData, runes: RuneData): (reference: string) => string {
  const runeArt = new Set(Object.values(runes).flatMap((rune) => [rune.icon, rune.socketArtShown]));
  const itemArt = new Set(Object.values(items).map((item) => item.icon));
  const urls = { runes: tooltipArtUrl(`${base}/runes`), items: tooltipArtUrl(`${base}/items`), panel: tooltipArtUrl(`${base}/paperdoll`) };

  return (reference) => (runeArt.has(reference) ? urls.runes : itemArt.has(reference) ? urls.items : urls.panel)(reference);
}
