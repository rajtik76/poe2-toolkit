/** What everything worn gives, stat by stat: each value with the slot and the item, or the rune on the body, it comes from. */

import { itemStats } from '@poe2-toolkit/item-core';
import type { ItemStatsData, ItemStatSource } from '@poe2-toolkit/item-core';

import { tattooSocketStats } from './tattoos.js';
import type { Equipment, PaperdollCoreData, WornOptions } from './types.js';
import { wornEquipment } from './worn.js';

/** The data the stats are read from: the rules', and what item-core reads an item's stats of. */
export type EquipmentStatsData = PaperdollCoreData & ItemStatsData;

/** What of the equipment gives a stat: the item in a slot, with what of it does, or the rune in a socket on the body. */
export type EquipmentStatSource =
  | { kind: 'item'; slot: string; source: ItemStatSource }
  | { kind: 'tattoo'; socket: number; name: string };

/** A stat, its raw value, and what gives it. */
export interface EquipmentStat {
  stat: string;
  value: number;
  source: EquipmentStatSource;
  /** Of a jewel in an item: item-core's mark of what goes to the passives in its radius, in no total. */
  radiusPassives?: 'small' | 'notable';
}

/** What the character has of what only some have, which weapon set it holds, and the runes on its body. */
export interface EquipmentStatsOptions extends Omit<WornOptions, 'slots'> {
  /** The weapon set held: the weapons of the other sets give nothing. The first without it. */
  weaponSet?: 1 | 2 | 3;
  /** The runes on the body, by socket. They give their stats only to a character that has the sockets (`tattoos`). */
  tattooedRunes?: readonly (string | null)[];
}

/**
 * What the character's equipment gives with one weapon set held, stat by stat, each value with its source: every item
 * worn ({@link wornEquipment}; one its slot does not take, a blocked or a locked one gives nothing) by item-core's
 * `itemStats`, and the runes on the body. item-core's `statTotals` sums them. Values are raw; a `local_...` stat is of
 * its item, not of the character, and a stat that acts on other items ("increased bonuses gained from Equipped Rings")
 * is one more value, applied to nothing.
 *
 * @throws as `itemStats` does, for a worn item with a mod, an augment or a kind of quality the data lacks.
 */
export function equipmentStats(data: EquipmentStatsData, equipment: Equipment, options: EquipmentStatsOptions = {}): EquipmentStat[] {
  const { weaponSet = 1, tattooedRunes = [], ...worn } = options;
  const items = wornEquipment(data, equipment, worn).slots.flatMap(({ id, weaponSet: set, worn: item }): EquipmentStat[] =>
    item === null || (set !== undefined && set !== weaponSet)
      ? []
      : itemStats(data, item.item).map((each) => ({ ...each, source: { kind: 'item', slot: id, source: each.source } })),
  );
  const tattoos = options.tattoos === true ? tattooSocketStats(data, tattooedRunes) : [];

  return [...items, ...tattoos.map(({ stat, value, socket, rune }): EquipmentStat => ({ stat, value, source: { kind: 'tattoo', socket, name: rune } }))];
}
