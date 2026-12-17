import { newItem, withAugments } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemMod } from '@poe2-toolkit/item-core';
import { rollMods } from '@poe2-toolkit/mod-extractor/rolls';
import type { Equipment } from '@poe2-toolkit/paperdoll-core';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { ItemSource } from '../data/itemBundle';
import { raritiesOf } from '../items/itemBuild';
import { DEFAULT_ITEM_LEVEL } from '../items/urlState';

/** One item of the sample: its slot, its base, the augments meant for its sockets, the implicits as rolled. */
interface SampleItem {
  slot: string;
  base: string;
  augments?: readonly (string | null)[];
  implicits?: readonly ItemMod[];
}

/**
 * The sheet's example character: a crossbow in the first weapon set, a spear and a buckler in the second, a talisman in
 * the third (shown once the character has one), a third ring (likewise), armour with
 * runes, an Abyss eye, a soul core and an idol (the Ward Rune, the soul core and the idol have no socket art of their
 * own in the game's data: they show their kind's), a belt that rolled two charm slots, flasks and charms.
 */
export const SAMPLE: readonly SampleItem[] = [
  { slot: 'Weapon1', base: 'Makeshift Crossbow', augments: ['Soul Core of Vizoma', 'Lesser Desert Rune'] },
  { slot: 'Weapon2', base: 'Hunting Spear', augments: ['Iron Rune'] },
  { slot: 'Offhand2', base: 'Wooden Buckler', augments: ['Idol of Silk'] },
  // A Druid's third set: a talisman. And a Ritualist's third ring.
  { slot: 'Weapon3', base: 'Changeling Talisman' },
  { slot: 'Ring3', base: 'Sapphire Ring' },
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

/** The seed the sheet opens with, so the example is the same each time it loads. */
export const SAMPLE_SEED = 1;

/** A random number in [0, 1) from a seed, the same numbers each time (mulberry32): the example's rolls repeat. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;

    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The sample as item-core's items: each of the highest rarity its base takes here (rare, a flask or a charm magic), its
 * mods rolled as the game rolls them (mod-extractor's `rollMods`, at the items sheet's item level), as many sockets as the base rolls with the augments where the game's rules let them in (`withAugments`). A
 * base this extract lacks is left out.
 */
export function sampleEquipment(source: ItemSource, runes: RuneData, random: () => number, sample: readonly SampleItem[] = SAMPLE): Equipment {
  const data = { items: source.items, augments: runes };

  return Object.fromEntries(
    sample.flatMap(({ slot, base, augments = [], implicits }): [string, ItemInstance][] => {
      if (!Object.hasOwn(source.items, base)) {
        return [];
      }

      const rarity = raritiesOf(source.items[base]!).at(-1)!;
      const explicits = rollMods(source.items[base]!, source.mods, [], { rarity, itemLevel: DEFAULT_ITEM_LEVEL }, random);
      const item = withAugments(data, newItem(data, base, rarity), augments);

      return [[slot, { ...item, ...(explicits.length > 0 && { explicits }), ...(implicits !== undefined && { implicits }) }]];
    }),
  );
}
