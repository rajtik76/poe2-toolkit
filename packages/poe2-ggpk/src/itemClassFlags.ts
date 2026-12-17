/**
 * The schema's `ItemClassFlags` enum, in its order: `ItemClasses.ItemClassFlags` and
 * `SoulCoreStatCategories.ItemClassFlag` hold the index. `WEAPON` marks the martial weapons (a bow, a sword, a crossbow;
 * no wand, staff or sceptre). An index past the list (`SoulCoreStatCategories.ItemClassFlag` 8) names none.
 */
export const ITEM_CLASS_FLAGS = ['WEAPON', 'ONE_HAND', 'MELEE', 'OFF_HAND', 'FLASK', 'ARMOUR', 'JEWELLERY', 'CURRENCY'] as const;

export type ItemClassFlag = (typeof ITEM_CLASS_FLAGS)[number];

/** The flag an index of the enum names, `null` for one past it or none. */
export function itemClassFlag(index: number | null | undefined): ItemClassFlag | null {
  return index != null ? ITEM_CLASS_FLAGS[index] ?? null : null;
}
