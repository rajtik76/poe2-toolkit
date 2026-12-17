/**
 * An item as item-core holds it (`ItemInstance`: a base, a unique on it, its rarity, quality, rolled mods and the augments
 * in its sockets) as the `kind: 'item'` input of `buildTooltip`.
 */

import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import { socketedAugments } from '@poe2-toolkit/item-core';
import type { CoreAugment, CoreBase, ItemInstance } from '@poe2-toolkit/item-core';

import type { ItemTooltipInput, TooltipAugment, TooltipItem, TooltipItemMod, TooltipMod, TooltipModRung } from './types.js';

/** What an item's tooltip is built from beside the item: the extractors' data, each by its name or key. */
export interface ItemInstanceData {
  /** item-extractor's data: the item's base, and its unique. */
  items: Readonly<Record<string, TooltipItem & CoreBase>>;
  /** rune-extractor's data: the augments in its sockets. */
  augments: Readonly<Record<string, TooltipAugment & CoreAugment>>;
  /** mod-extractor's data: its implicits and explicits. */
  mods: Readonly<Record<string, TooltipMod>>;
  /** mod-extractor's `descriptions`, and rune-extractor's for the socketed augments: what writes a mod at its roll. */
  descriptions?: StatDescriptions | readonly StatDescriptions[];
  /** mod-extractor's `ladders`, what the advanced view counts a tier over. */
  modLadders?: Readonly<Record<string, TooltipModRung>>;
}

/**
 * The tooltip input of an item as item-core holds it: its base by `name` and `item` (a unique by its base, its name as
 * `title` and its own flavour text), its rarity, quality and corruption, the base's implicits at the values the item
 * rolled (`ItemInstance.implicits`, an implicit without one at its whole range), its explicits, and the augments in its
 * sockets with the slots of theirs that apply to it (item-core's `socketedAugments`). `null` for a base or a unique the
 * data does not have. Spread it to add what the item does not hold: `{ ...input, itemLevel, advanced: true }`.
 */
export function itemInstanceInput(data: ItemInstanceData, instance: ItemInstance): ({ kind: 'item' } & ItemTooltipInput) | null {
  const item = Object.hasOwn(data.items, instance.base) ? data.items[instance.base]! : undefined;
  const unique = instance.unique !== undefined && Object.hasOwn(data.items, instance.unique) ? data.items[instance.unique] : undefined;

  if (item === undefined || (instance.unique !== undefined && unique === undefined)) {
    return null;
  }

  const rolled = new Map((instance.implicits ?? []).map((mod) => [mod.id, mod.values]));
  const implicits = (item.implicits ?? []).map((id): TooltipItemMod => (rolled.has(id) ? { id, values: rolled.get(id)! } : id));
  const socketed = socketedAugments(data, instance);

  return {
    kind: 'item',
    name: instance.base,
    item,
    mods: data.mods,
    ...(data.descriptions !== undefined && { descriptions: data.descriptions }),
    ...(data.modLadders !== undefined && { modLadders: data.modLadders }),
    rarity: instance.rarity,
    ...(unique !== undefined && { title: instance.unique!, flavourText: unique.flavourText }),
    ...(instance.quality !== undefined && { quality: instance.quality }),
    ...(instance.corrupted === true && { corrupted: true }),
    implicits,
    explicits: instance.explicits ?? [],
    ...(socketed.augments.length > 0 && socketed),
  };
}
