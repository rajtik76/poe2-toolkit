import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { ModData, ModLadders } from '@poe2-toolkit/mod-extractor';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';
import { tooltipArtUrl } from './tooltipBundle';

/** item-extractor's and mod-extractor's output, as `extract-data.mjs` writes them under `items/` and `mods/`. */
export interface ItemSource {
  /** Patch the extract came from. */
  patch: string;
  /** items.json, untouched: every base and unique by its name. */
  items: ItemData;
  /** mods.json, untouched: every mod by its id, which an item's `implicits` name. */
  mods: ModData;
  /** stat-descriptions.json, untouched: the bundle's `descriptions`, what writes a mod at its values. */
  descriptions: StatDescriptions;
  /** mod-ladders.json, untouched: the bundle's `ladders`, what the advanced view counts a mod's tier over. */
  ladders: ModLadders;
}

/** Loads the items and the mods, `base` being the data root that holds `items/` and `mods/`. */
export async function loadItemSource(base: string, fetchers: Fetchers): Promise<ItemSource> {
  const [meta, items, mods, descriptions, ladders] = await Promise.all([
    fetchers.json(`${base}/items/meta.json`),
    fetchers.json(`${base}/items/items.json`),
    fetchers.json(`${base}/mods/mods.json`),
    fetchers.json(`${base}/mods/stat-descriptions.json`),
    fetchers.json(`${base}/mods/mod-ladders.json`),
  ]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('items meta.json has no patch');
  }

  if (!isRecord(items)) {
    throw new Error('items.json is not an object');
  }

  if (!isRecord(mods)) {
    throw new Error('mods.json is not an object');
  }

  if (!isRecord(descriptions) || !Array.isArray(descriptions.blocks) || !isRecord(descriptions.stats)) {
    throw new Error('stat-descriptions.json is not stat descriptions');
  }

  if (!isRecord(ladders)) {
    throw new Error('mod-ladders.json is not an object');
  }

  return {
    patch: meta.patch,
    items: items as ItemData,
    mods: mods as ModData,
    descriptions: descriptions as unknown as StatDescriptions,
    ladders: ladders as ModLadders,
  };
}

/**
 * Where an item tooltip's images are served: the icons of the skills the item grants from item-extractor's icons (it
 * packs them beside the items' own), everything else (the frame, the separator) from tooltip-extractor's.
 */
export function itemTooltipArtUrl(itemBase: string, tooltipBase: string, grantedIcons: readonly (string | null)[]): (reference: string) => string {
  const itemArt = tooltipArtUrl(itemBase);
  const tooltipArt = tooltipArtUrl(tooltipBase);
  const own = new Set(grantedIcons);

  return (reference) => (own.has(reference) ? itemArt(reference) : tooltipArt(reference));
}
