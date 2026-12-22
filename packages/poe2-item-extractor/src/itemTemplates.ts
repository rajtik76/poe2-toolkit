/**
 * What a base takes from its item template chain (ggpk's `itemTemplateChain`): the tags it rolls mods by, the sockets it
 * can have, the slot it goes in, its rarities and its quality.
 */

import { itemTemplateChain, templateField, templateMaxSockets } from '@poe2-toolkit/ggpk';
import type { GgpkSource, ItemTemplateFile } from '@poe2-toolkit/ggpk';

export { parseItemTemplate, templatePath } from '@poe2-toolkit/ggpk';
export type { ItemTemplateFile } from '@poe2-toolkit/ggpk';

/** The rarities an item can have, in the game's order: its `Rarity` table's rows, which a test holds them to. */
export const ITEM_RARITIES = ['normal', 'magic', 'rare', 'unique'] as const;

export type ItemRarity = (typeof ITEM_RARITIES)[number];

/** What a base takes from its template chain. */
export interface ItemTemplate {
  /**
   * `Base { tag }` of every template in the chain, root first, less those a `remove_tag` drops: a file's removals apply
   * after its own tags, to every tag the chain has by then (a fishing rod's `remove_tag = "weapon"` drops its parent's).
   */
  tags: string[];
  /** The most sockets `Sockets { socket_info }` rolls: its entries below the level `9999`, which never rolls. */
  maxSockets: number;
  /** `Mods { inventory_type }`: the slot the item goes in, `Weapon`, `Offhand`, `Helm`, `Ring`, `Flask`; `null` for none. */
  inventoryType: string | null;
  /**
   * `Mods { enable_rarity, disable_rarity }` applied down the chain, root first, a file's enables before its disables (no
   * template of the game enables in the same file a rarity it disables); in the game's order.
   */
  rarities: ItemRarity[];
  /** `Quality { max_quality }`; `0` without a `Quality` component, which rings, amulets and belts lack. */
  maxQuality: number;
}

function isRarity(value: string): value is ItemRarity {
  return (ITEM_RARITIES as readonly string[]).includes(value);
}

/** Rarities enabled and disabled down the chain, root first: a file's enables, then its disables. */
function raritiesOf(chain: ItemTemplateFile[]): ItemRarity[] {
  const rarities = new Set<ItemRarity>();

  for (const file of chain) {
    for (const rarity of file.components['Mods']?.['enable_rarity'] ?? []) {
      if (isRarity(rarity)) {
        rarities.add(rarity);
      }
    }

    for (const rarity of file.components['Mods']?.['disable_rarity'] ?? []) {
      if (isRarity(rarity)) {
        rarities.delete(rarity);
      }
    }
  }

  return ITEM_RARITIES.filter((rarity) => rarities.has(rarity));
}

function tagsOf(chain: ItemTemplateFile[]): string[] {
  let tags: string[] = [];

  for (const file of chain) {
    tags.push(...(file.components['Base']?.['tag'] ?? []));
    const removed = new Set(file.components['Base']?.['remove_tag'] ?? []);
    tags = tags.filter((tag) => !removed.has(tag));
  }

  return [...new Set(tags)];
}

/**
 * Reads a base's template chain from the bundles. `files` caches the template files across bases, which share most of
 * their chain.
 */
export async function loadItemTemplate(
  source: GgpkSource,
  id: string,
  files: Map<string, Promise<ItemTemplateFile | null>> = new Map(),
): Promise<ItemTemplate> {
  const chain = await itemTemplateChain(source, id, files);
  const quality = templateField(chain, 'Quality', 'max_quality');

  return {
    tags: tagsOf(chain),
    maxSockets: templateMaxSockets(chain),
    inventoryType: templateField(chain, 'Mods', 'inventory_type') ?? null,
    rarities: raritiesOf(chain),
    maxQuality: quality !== undefined && Number.isFinite(Number(quality)) ? Number(quality) : 0,
  };
}
