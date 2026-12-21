import { newItem, newUnique, withAugments, withJewels } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemMod } from '@poe2-toolkit/item-core';
import { rollMods } from '@poe2-toolkit/mod-extractor/rolls';
import type { Equipment } from '@poe2-toolkit/paperdoll-core';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { ItemSource } from '../data/itemBundle';
import { jewelOf, raritiesOf } from '../items/itemBuild';
import { DEFAULT_ITEM_LEVEL } from '../items/urlState';

/**
 * One item of the sample: its slot, its base (a unique on it), the augments meant for its sockets, the jewels for its
 * jewel sockets by base, the implicits as rolled.
 */
interface SampleItem {
  slot: string;
  base: string;
  unique?: string;
  augments?: readonly (string | null)[];
  jewels?: readonly (string | null)[];
  implicits?: readonly ItemMod[];
}

/**
 * The sheet's example character: a crossbow in the first weapon set, a spear and a buckler in the second, a talisman in
 * the third (shown once the character has one), a third ring (likewise), armour with
 * runes, an Abyss eye, a soul core and an idol (the Ward Rune, the soul core and the idol have no socket art of their
 * own in the game's data: they show their kind's), Tabula Rasa with four jewels in its six jewel sockets, gloves
 * Cadigan's Epiphany gave a jewel socket, a belt that rolled two charm slots, flasks and charms.
 */
export const SAMPLE: readonly SampleItem[] = [
  { slot: 'Weapon1', base: 'Makeshift Crossbow', augments: ['Soul Core of Vizoma', 'Lesser Desert Rune'] },
  { slot: 'Weapon2', base: 'Hunting Spear', augments: ['Iron Rune'] },
  { slot: 'Offhand2', base: 'Wooden Buckler', augments: ['Idol of Silk'] },
  // A Druid's third set: a talisman. And a Ritualist's third ring.
  { slot: 'Weapon3', base: 'Changeling Talisman' },
  { slot: 'Ring3', base: 'Sapphire Ring' },
  { slot: 'Helm1', base: 'Rusted Greathelm', augments: ["Amanamu's Gaze"] },
  { slot: 'BodyArmour1', base: 'Garment', unique: 'Tabula Rasa', jewels: ['Ruby', 'Emerald', 'Sapphire', 'Diamond'] },
  { slot: 'Gloves1', base: 'Stocky Mitts', augments: ["Cadigan's Epiphany"], jewels: ['Emerald'] },
  { slot: 'Boots1', base: 'Rough Greaves', augments: ['Lesser Ward Rune'] },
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
 * mods rolled as the game rolls them (mod-extractor's `rollMods`, at the items sheet's item level), as many sockets as the base rolls with the augments where the game's rules let them in (`withAugments`), and
 * the jewels in the jewel sockets they go in (`withJewels`). A unique is made on its base by `newUnique`, its own jewel
 * sockets with it; its mods are the server's, so none is rolled. A base or a unique this extract lacks is left out.
 */
export function sampleEquipment(source: ItemSource, runes: RuneData, random: () => number, sample: readonly SampleItem[] = SAMPLE): Equipment {
  const data = { items: source.items, augments: runes };

  return Object.fromEntries(
    sample.flatMap(({ slot, base, unique, augments = [], jewels = [], implicits }): [string, ItemInstance][] => {
      if (!Object.hasOwn(source.items, base) || (unique !== undefined && !Object.hasOwn(source.items, unique))) {
        return [];
      }

      const rarity = raritiesOf(source.items[base]!).at(-1)!;
      const explicits = unique !== undefined ? [] : rollMods(source.items[base]!, source.mods, [], { rarity, itemLevel: DEFAULT_ITEM_LEVEL }, random);
      const made = unique !== undefined ? newUnique(data, base, unique) : newItem(data, base, rarity);
      const item = withJewels(data, withAugments(data, made, augments), jewels.map((jewel) => (jewel === null ? null : jewelOf(jewel))));

      return [[slot, { ...item, ...(explicits.length > 0 && { explicits }), ...(implicits !== undefined && { implicits }) }]];
    }),
  );
}
