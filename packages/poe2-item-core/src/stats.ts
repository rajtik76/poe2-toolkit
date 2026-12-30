/** The stats of an item's own mods: what every rule of its sockets, limits and enchantments reads. */

import { own } from './own.js';
import type { CoreBase, CoreMod, ItemInstance } from './types.js';

/** The mods by id. */
interface ModsData {
  mods?: Readonly<Record<string, CoreMod>>;
}

/**
 * Each stat of the item's own mods with its value: its implicits, explicits and enchantments as rolled, and the base's
 * implicits the item lists no value for at the top of their range. None without `data.mods`.
 */
export function modStats(data: ModsData, item: ItemInstance, base: Pick<CoreBase, 'implicits'>): { stat: string; value: number }[] {
  const listed = [...(item.implicits ?? []), ...(item.explicits ?? []), ...(item.enchants ?? [])];
  const unlisted = (base.implicits ?? []).filter((id) => !listed.some((mod) => mod.id === id)).map((id) => ({ id, values: [] as readonly number[] }));

  return [...listed, ...unlisted].flatMap((mod) => (own(data.mods, mod.id)?.rolls ?? []).map((roll, index) => ({ stat: roll.stat, value: mod.values[index] ?? roll.max })));
}

/**
 * The stats of the item's own mods (its implicits, explicits and enchantments, the base's implicits), each once: what says which
 * augments and jewels it takes.
 * @throws When the item has mods and `data.mods` is not given: what goes in its sockets would be read wrong without them.
 */
export function itemStatIds(data: ModsData, item: ItemInstance, base: CoreBase): string[] {
  const mods = [...(item.implicits ?? []), ...(item.explicits ?? []), ...(item.enchants ?? []), ...(base.implicits ?? [])];

  if (mods.length > 0 && data.mods === undefined) {
    throw new Error(`${item.unique ?? item.base} has mods, and the data has none to read what goes in its sockets: give data.mods`);
  }

  return [...new Set(modStats(data, item, base).map(({ stat }) => stat))];
}
