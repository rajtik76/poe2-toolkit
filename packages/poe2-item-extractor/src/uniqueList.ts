/**
 * The uniques item-extractor knows, for an app that maps its own unique data (Path of Building's, a trade site's) to the
 * keys item-core's unique definitions take. The game's data has a unique's names, art and stash slot; its base, its mods
 * and its sockets are the server's, so they are not here.
 */

import type { ItemData, ItemVariant } from './buildItems.js';

/** A unique as the list gives it. */
export interface ItemUnique {
  /** Its key in `items.json`, and the key a unique definition takes: the name the game shows (`Words.Text2`). */
  name: string;
  /**
   * Its name in the game's data (`Words.Text`): the same as `name` for most, an older or inner one for a few
   * (`Kingsguard` for The Biting Gale). Data that names uniques by it maps through it.
   */
  internalName: string;
  /** Its stash category (`UniqueStashTypes.Id`): `Body Armour`, `Sword`, `Jewel`. */
  category: string | null;
  /** Its slot as gear, the same vocabulary as a base's; `null` for what is not gear. */
  gearCategory: string | null;
  /** Its art variants, the first its icon; an option of a definition picks one by its index. */
  variants: ItemVariant[];
}

/** Every unique of the data, by name. */
export function uniqueList(data: ItemData): ItemUnique[] {
  return Object.entries(data)
    .flatMap(([name, item]) =>
      item.rarity === 'unique'
        ? [{ name, internalName: item.internalName!, category: item.category, gearCategory: item.gearCategory, variants: item.variants! }]
        : [],
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}
