import type { Item, ItemData } from '@poe2-toolkit/item-extractor';

/** An item of the list: its name (its key in items.json) and its entry. */
export interface ItemEntry {
  name: string;
  item: Item;
}

/** Every item, by name. */
export function itemEntries(items: ItemData): ItemEntry[] {
  return Object.entries(items)
    .map(([name, item]) => ({ name, item }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The gear categories the items have (item-extractor's `gearCategory`), by name: the slot chips. */
export function gearCategories(entries: readonly ItemEntry[]): string[] {
  return [...new Set(entries.flatMap(({ item }) => (item.gearCategory === null ? [] : [item.gearCategory])))].sort((a, b) => a.localeCompare(b));
}

/** What the list keeps. */
export interface ItemFilter {
  query: string;
  /** Gear only: an item with a `gearCategory`. */
  gear: boolean;
  /** Picked slots; none keeps every slot. */
  categories: ReadonlySet<string>;
  /** Picked rarities (`normal`, `unique`); none keeps both. */
  rarities: ReadonlySet<string>;
}

/**
 * The items the filter keeps: the search in the name, a unique's name in the game's data (`internalName`: Kingsguard
 * finds The Biting Gale) or the class (case-insensitive), gear, a picked slot and rarity.
 */
export function findItems(entries: readonly ItemEntry[], { query, gear, categories, rarities }: ItemFilter): ItemEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter(
    ({ name, item }) =>
      (!gear || item.gearCategory !== null) &&
      (categories.size === 0 || (item.gearCategory !== null && categories.has(item.gearCategory))) &&
      (rarities.size === 0 || rarities.has(item.rarity)) &&
      (needle === '' ||
        [name, item.internalName ?? '', item.classLabel ?? item.itemClass ?? ''].some((text) => text.toLowerCase().includes(needle))),
  );
}
