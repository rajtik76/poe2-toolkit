import { affixLimits, newItem, newUnique, withAugments, withJewels } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemMod, UniqueDefinition } from '@poe2-toolkit/item-core';
import { rollMods } from '@poe2-toolkit/mod-extractor/rolls';
import type { Equipment } from '@poe2-toolkit/paperdoll-scene';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { ItemSource } from '../data/itemBundle';
import { SAMPLE_UNIQUES } from '../data/sampleUniques';
import { fittingUniques, jewelOf, raritiesOf } from '../items/itemBuild';
import { DEFAULT_ITEM_LEVEL } from '../items/urlState';

/**
 * One item of the sample, all by the game's ids: its slot, its base or the unique (whose definition says its base), the augments for its
 * sockets, the jewels for its jewel sockets by base, the implicits as rolled.
 */
type SampleItem = ({ base: string; unique?: never } | { unique: string; base?: never }) & {
  slot: string;
  augments?: readonly (string | null)[];
  jewels?: readonly (string | null)[];
  implicits?: readonly ItemMod[];
};

/**
 * The sheet's example character: a crossbow in the first weapon set, a spear and a buckler in the second, a talisman in
 * the third (shown once the character has one), a third ring (likewise), armour with
 * runes, an Abyss eye, a soul core and an idol (the Ward Rune, the soul core and the idol have no socket art of their
 * own in the game's data: they show their kind's), Tabula Rasa with four jewels in its six jewel sockets, gloves
 * Cadigan's Epiphany gave a jewel socket, a belt that rolled two charm slots, flasks and charms, one Transcendent arm.
 */
export const SAMPLE: readonly SampleItem[] = [
  { slot: 'Weapon1', base: 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1', augments: ['Metadata/Items/SoulCores/SoulCoreVision', 'Metadata/Items/SoulCores/RuneFireLesser'] },
  { slot: 'Weapon2', base: 'Metadata/Items/Weapons/OneHandWeapons/OneHandSpears/FourSpear3', augments: ['Metadata/Items/SoulCores/RuneEnhance'] },
  { slot: 'Offhand2', base: 'Metadata/Items/Armours/Shields/FourShieldDex2', augments: ['Metadata/Items/SoulCores/IdolSpecial7'] },
  // Master at Arms' third set: a talisman. And a Ritualist's third ring.
  { slot: 'Weapon3', base: 'Metadata/Items/Weapons/TwoHandWeapons/Talismans/Talisman1' },
  { slot: 'Ring3', base: 'Metadata/Items/Rings/FourRing4' },
  { slot: 'Helm1', base: 'Metadata/Items/Armours/Helmets/FourHelmetStr1', augments: ['Metadata/Items/SoulCores/AmanamusGaze'] },
  { slot: 'BodyArmour1', unique: 'Tabula Rasa', jewels: ['Metadata/Items/Jewels/JewelStr', 'Metadata/Items/Jewels/JewelDex', 'Metadata/Items/Jewels/JewelInt', 'Metadata/Items/Jewels/JewelDiamond'] },
  { slot: 'Gloves1', base: 'Metadata/Items/Armours/Gloves/FourGlovesStr1', augments: ['Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket'], jewels: ['Metadata/Items/Jewels/JewelDex'] },
  { slot: 'Boots1', base: 'Metadata/Items/Armours/Boots/FourBootsStr1', augments: ['Metadata/Items/SoulCores/RuneWard1Lesser'] },
  { slot: 'Amulet1', base: 'Metadata/Items/Amulets/FourAmulet4' },
  { slot: 'Ring1', base: 'Metadata/Items/Rings/FourRing1' },
  { slot: 'Ring2', base: 'Metadata/Items/Rings/FourRing3' },
  { slot: 'Belt1', base: 'Metadata/Items/Belts/FourBelt9', implicits: [{ id: 'BeltImplicitCharmSlots3', values: [2] }] },
  { slot: 'LifeFlask', base: 'Metadata/Items/Flasks/FourFlaskLife1' },
  { slot: 'ManaFlask', base: 'Metadata/Items/Flasks/FourFlaskMana1' },
  { slot: 'Charm1', base: 'Metadata/Items/Flasks/FourCharm1' },
  { slot: 'Charm2', base: 'Metadata/Items/Flasks/FourCharm8' },
  { slot: 'IncursionArmLeft', base: 'Metadata/Items/Incursion/Arm2' },
];

/** The example's runes on the body, by socket: a helmet's, two of a body armour, gloves' and boots'. */
// Saqawal's Rune of Memory, Craiceann's Rune of Warding, two Greater Robust Runes, Farrul's Rune of the Chase.
export const SAMPLE_TATTOOS = ['Metadata/Items/SoulCores/RuneSpecial11', 'Metadata/Items/SoulCores/RuneSpecial10', 'Metadata/Items/SoulCores/RuneStrengthGreater', 'Metadata/Items/SoulCores/RuneStrengthGreater', 'Metadata/Items/SoulCores/RuneSpecial9'] as const;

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
 * the jewels in the jewel sockets they go in (`withJewels`). A unique is made from its definition by `newUnique` (its
 * base, its mods, its jewel sockets); a definition `checkUniqueDefinitions` finds a problem in, and a base this extract
 * lacks, are left out.
 */
export function sampleEquipment(
  source: ItemSource,
  runes: RuneData,
  random: () => number,
  sample: readonly SampleItem[] = SAMPLE,
  uniques: readonly UniqueDefinition[] = SAMPLE_UNIQUES,
): Equipment {
  const data = { items: source.items, augments: runes, mods: source.mods, uniques: fittingUniques(source, uniques) };

  return Object.fromEntries(
    sample.flatMap(({ slot, base, unique, augments = [], jewels = [], implicits }): [string, ItemInstance][] => {
      const made = unique !== undefined ? uniqueItem(data, unique) : baseItem(source, data, base!, random);

      if (made === null) {
        return [];
      }

      const item = withJewels(data, withAugments(data, made, augments), jewels.map((jewel) => (jewel === null ? null : jewelOf(jewel))));

      return [[slot, { ...item, ...(implicits !== undefined && { implicits }) }]];
    }),
  );
}

/** A unique from its definition (one that fits the data); null for one without. */
function uniqueItem(data: Parameters<typeof newUnique>[0], unique: string): ItemInstance | null {
  return data.uniques?.some((definition) => definition.unique === unique) === true ? newUnique(data, unique) : null;
}

/** A base at the highest rarity it takes here, its mods rolled; null for a base this extract lacks. */
function baseItem(source: ItemSource, data: Parameters<typeof newItem>[0], base: string, random: () => number): ItemInstance | null {
  if (!Object.hasOwn(source.items, base)) {
    return null;
  }

  const rarity = raritiesOf(source.items[base]!).at(-1)!;
  const limits = affixLimits({ items: source.items, mods: source.mods }, { base, rarity, sockets: [] }, rarity);
  const explicits = rollMods(source.items[base]!, source.mods, [], { rarity, itemLevel: DEFAULT_ITEM_LEVEL, limits }, random);
  const made = newItem(data, base, rarity);

  return explicits.length > 0 ? { ...made, explicits } : made;
}
