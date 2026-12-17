import { newItem, withAugments } from '@poe2-toolkit/item-core';
import type { ItemCoreData, ItemInstance, ItemMod } from '@poe2-toolkit/item-core';
import type { Equipment } from '@poe2-toolkit/paperdoll-core';

/** One item of the sample: its slot, its base, the augments meant for its sockets, the implicits as rolled. */
interface SampleItem {
  slot: string;
  base: string;
  augments?: readonly (string | null)[];
  implicits?: readonly ItemMod[];
}

/**
 * The sheet's example character: a crossbow in the first weapon set, a spear and a buckler in the second, armour with
 * runes, an Abyss eye, a soul core and an idol (the Ward Rune, the soul core and the idol have no socket art of their
 * own in the game's data: they show their kind's), a belt that rolled two charm slots, flasks and charms.
 */
export const SAMPLE: readonly SampleItem[] = [
  { slot: 'Weapon1', base: 'Makeshift Crossbow', augments: ['Soul Core of Vizoma', 'Lesser Desert Rune'] },
  { slot: 'Weapon2', base: 'Hunting Spear', augments: ['Iron Rune'] },
  { slot: 'Offhand2', base: 'Wooden Buckler', augments: ['Idol of Silk'] },
  { slot: 'Helm1', base: 'Rusted Greathelm', augments: ["Amanamu's Gaze"] },
  { slot: 'BodyArmour1', base: 'Vaal Cuirass', augments: ['Iron Rune', 'Lesser Ward Rune'] },
  { slot: 'Gloves1', base: 'Stocky Mitts', augments: ['Lesser Storm Rune'] },
  { slot: 'Boots1', base: 'Rough Greaves', augments: ['Lesser Desert Rune'] },
  { slot: 'Amulet1', base: 'Jade Amulet' },
  { slot: 'Ring1', base: 'Iron Ring' },
  { slot: 'Ring2', base: 'Ruby Ring' },
  { slot: 'Belt1', base: 'Heavy Belt', implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] },
  { slot: 'LifeFlask', base: 'Lesser Life Flask' },
  { slot: 'ManaFlask', base: 'Lesser Mana Flask' },
  { slot: 'Charm1', base: 'Thawing Charm' },
  { slot: 'Charm2', base: 'Ruby Charm' },
];

/**
 * The sample as item-core's items: each a rare of its base with as many sockets as the base rolls, the augments put in
 * where the game's rules let them in (`withAugments`). A base this extract lacks is left out.
 */
export function sampleEquipment(data: ItemCoreData, sample: readonly SampleItem[] = SAMPLE): Equipment {
  return Object.fromEntries(
    sample.flatMap(({ slot, base, augments = [], implicits }): [string, ItemInstance][] => {
      if (!Object.hasOwn(data.items, base)) {
        return [];
      }

      const item = withAugments(data, newItem(data, base, 'rare'), augments);

      return [[slot, implicits === undefined ? item : { ...item, implicits }]];
    }),
  );
}
