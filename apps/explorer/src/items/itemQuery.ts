import type { Item } from '@poe2-toolkit/item-extractor';
import type { ItemSource } from '../data/itemBundle';

/** What names an item in a list: the items and the mods their implicits name. */
type Named = Pick<ItemSource, 'items' | 'mods'>;

/** An item of the list: the game's id (its key in items.json), its name, its entry and what the list says of it. */
export interface ItemEntry {
  id: string;
  name: string;
  item: Item;
  /** Its class, and of one of several bases of a name what tells it from the others; empty for neither. */
  detail: string;
}

/**
 * What tells a base from the others of its name: the skills it grants and its implicits as the game writes them (Shrine
 * Sceptre's three Purities, a Two-Stone Ring's three pairs of resistances), else its id.
 */
export function toldApart({ items, mods }: Named, id: string): string {
  const { grantedSkills, implicits } = items[id]!;
  const shown = [...grantedSkills.map((skill) => skill.name), ...implicits.flatMap((mod) => mods[mod]?.stats ?? [])];

  return shown.length === 0 ? id : shown.join(' / ');
}

/** The name of a base in a select: of several of one name, with what tells it from the others. */
export function baseLabel(source: Named, id: string): string {
  const { name, baseVariants } = source.items[id]!;

  return baseVariants === null ? name : `${name} · ${toldApart(source, id)}`;
}

/** The class of an item as its tooltip names it, else the game's id of it, else its slot. */
const classOf = (item: Item): string | null => item.classLabel ?? item.itemClass ?? item.gearCategory;

/** Every item, by name. */
export function itemEntries(source: Named): ItemEntry[] {
  return Object.entries(source.items)
    .map(([id, item]) => ({ id, name: item.name, item, detail: [classOf(item) ?? [], item.baseVariants === null ? [] : toldApart(source, id)].flat().join(' · ') }))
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
 * The items the filter keeps: the search in the name, the id (a unique's name in the game's data: Kingsguard finds The
 * Biting Gale) or what the list says of it, its class (case-insensitive), gear, a picked slot and rarity.
 */
export function findItems(entries: readonly ItemEntry[], { query, gear, categories, rarities }: ItemFilter): ItemEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter(
    ({ id, name, item, detail }) =>
      (!gear || item.gearCategory !== null) &&
      (categories.size === 0 || (item.gearCategory !== null && categories.has(item.gearCategory))) &&
      (rarities.size === 0 || rarities.has(item.rarity)) &&
      (needle === '' || [name, id, detail].some((text) => text.toLowerCase().includes(needle))),
  );
}
