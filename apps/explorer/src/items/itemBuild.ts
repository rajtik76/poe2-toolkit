import { pickStatDescriptions, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { newItem, socketedAugments, socketProblem, withAugments, withQuality } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { Item } from '@poe2-toolkit/item-extractor';
import type { Mod } from '@poe2-toolkit/mod-extractor';
import { addableMods, gameTier, spawnWeight } from '@poe2-toolkit/mod-extractor/rolls';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { TooltipInput } from '@poe2-toolkit/tooltip-core';
import type { ItemSource } from '../data/itemBundle';
import type { ItemRarity, ItemsPick, PickedMod } from './urlState';

/** What buildTooltip is given for an item. */
export type ItemInput = Extract<TooltipInput, { kind: 'item' }>;

/** Whether a base takes mods here: gear with a mod domain. A unique's mods are not in the game's data. */
export function craftable(item: Item): boolean {
  return item.rarity === 'normal' && item.gearCategory !== null && item.modDomain !== null;
}

/** The rarities a base can be made here: normal, and magic and rare where item-extractor's `rarities` has them (a flask or a charm is never rare). */
export function raritiesOf(item: Item): ItemRarity[] {
  if (!craftable(item)) {
    return ['normal'];
  }

  return ['normal', ...(['magic', 'rare'] as const).filter((rarity) => (item.rarities ?? []).includes(rarity))];
}

/** The quality the item's quality chip sets: the most it takes (item-extractor's `maxQuality`), 0 for none. */
export function qualityOf(item: Item): number {
  return item.maxQuality ?? 0;
}

/**
 * The pick as item-core's item: a base of gear with as many sockets as the base rolls (`newItem`), the quality it takes
 * (`withQuality`) and, once the augments load, those the pick names where the game's rules let them in (`withAugments`).
 * Null for no pick, a name the data lacks and what takes no mods (a unique: its base is unknown).
 */
export function itemInstanceOf(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): ItemInstance | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;

  if (item === null || !craftable(item)) {
    return null;
  }

  const data = { items: source.items, augments: runes ?? {} };
  const made = withQuality(data, newItem(data, pick.item!, pick.rarity), pick.quality);

  return runes === null ? made : withAugments(data, made, pick.sockets);
}

/** The augments that go in the item's socket at `index` by item-core's `socketProblem` (the game's rules), in runes.json's order. */
export function socketOptions(source: ItemSource, runes: RuneData, item: ItemInstance, index: number): string[] {
  return Object.keys(runes).filter((name) => socketProblem({ items: source.items, augments: runes }, item, index, name) === null);
}

/** The picked mods the data has: a key from an older extract, or a typo in the URL, is left out. */
export function knownMods(source: ItemSource, mods: readonly PickedMod[]): PickedMod[] {
  return mods.filter(({ id, values }) => Object.hasOwn(source.mods, id) && source.mods[id]!.rolls.length === values.length);
}

/**
 * What buildTooltip is given for the pick: the item's entry, the mods it names and the ones put on it looked up in
 * mod-extractor's data, the description blocks their stats need (picked with ggpk's `pickStatDescriptions`, so the panel
 * shows them, not the whole file), and the ladders the advanced view counts tiers over. Null for a name the data lacks.
 */
export function itemInput(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): ItemInput | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;

  if (item === null) {
    return null;
  }

  const explicits = pick.rarity === 'normal' ? [] : knownMods(source, pick.mods);
  const ids = [...item.implicits, ...explicits.map(({ id }) => id)];
  const mods = Object.fromEntries(ids.flatMap((id) => (Object.hasOwn(source.mods, id) ? [[id, source.mods[id]!]] : [])));
  const stats = Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat));
  const instance = itemInstanceOf(source, pick, runes);
  // The augments in its sockets and their slots that apply to it, by item-core: the tooltip shows their lines summed.
  const socketed = instance === null || runes === null ? null : socketedAugments({ items: source.items, augments: runes }, instance);

  return {
    kind: 'item',
    name: pick.item!,
    item,
    mods,
    descriptions: pickStatDescriptions(statIndexOf(source.descriptions), stats),
    ...(pick.rarity !== 'normal' && { rarity: pick.rarity, explicits }),
    modLadders: source.ladders,
    itemLevel: pick.itemLevel,
    ...(pick.advanced && { advanced: true }),
    // The quality item-core keeps to what the base takes: none for a ring's from a link.
    ...(instance?.quality !== undefined && { quality: instance.quality }),
    ...(socketed !== null && socketed.augments.length > 0 && socketed),
  };
}

/** A mod as an option to put on the item: its key and what the option reads, its tier as the game counts it first. */
export interface ModOption {
  id: string;
  label: string;
}

/**
 * The prefixes or suffixes that can still go on the item, by mod-extractor's `addableMods` (the game's rules), each
 * labelled with its tier (`gameTier`) and its lines, by group and best tier first.
 */
export function modOptions(source: ItemSource, item: Item, pick: ItemsPick, type: 'Prefix' | 'Suffix'): ModOption[] {
  if (pick.rarity === 'normal') {
    return [];
  }

  const ids = knownMods(source, pick.mods).map(({ id }) => id);

  return addableMods(item, source.mods, ids, { rarity: pick.rarity, itemLevel: pick.itemLevel })
    .filter((id) => source.mods[id]!.generationType === type)
    .map((id) => {
      const mod = source.mods[id]!;
      const tier = gameTier(item, source.ladders, id);

      return { id, mod, tier, group: mod.group ?? '', rank: tier ?? Infinity };
    })
    .sort((a, b) => a.group.localeCompare(b.group) || a.rank - b.rank)
    .map(({ id, mod, tier }) => ({ id, label: `${tier === null ? '' : `T${tier} · `}${mod.stats.join(' / ')}` }));
}

/** A value within a roll's range, from a random number in [0, 1). */
function rollOf(min: number, max: number, random: number): number {
  return min + Math.floor(random * (max - min + 1));
}

/** The mod with each roll at a random value of its range. */
export function rolledMod(id: string, mod: Mod, random: () => number): PickedMod {
  return { id, values: mod.rolls.map(({ min, max }) => rollOf(min, max, random())) };
}

/** The mod with each roll at the top of its range: what a mod picked by hand starts at. */
export function topMod(id: string, mod: Mod): PickedMod {
  return { id, values: mod.rolls.map(({ max }) => max) };
}

/**
 * The item with every slot its rarity has filled at random, as the game rolls: each mod picked among those that can
 * still go on (`addableMods`), by the weight it rolls with there (`spawnWeight`), each roll at a random value. The mods
 * already on it stay.
 */
export function rollMods(source: ItemSource, item: Item, pick: ItemsPick, random: () => number): PickedMod[] {
  const rolled = knownMods(source, pick.mods);

  if (pick.rarity === 'normal') {
    return rolled;
  }

  for (;;) {
    const options = addableMods(item, source.mods, rolled.map(({ id }) => id), { rarity: pick.rarity, itemLevel: pick.itemLevel });
    const weights = options.map((id) => spawnWeight(item, source.mods[id]!));
    const total = weights.reduce((sum, weight) => sum + weight, 0);

    if (total === 0) {
      return rolled;
    }

    let at = random() * total;
    const index = weights.findIndex((weight) => (at -= weight) < 0);
    // A random number at the very top of [0, 1) can land past the last weight by rounding: the last option then.
    const id = options[index === -1 ? options.length - 1 : index]!;

    rolled.push(rolledMod(id, source.mods[id]!, random));
  }
}

/**
 * The picked mods that still go on the item at its rarity and item level, by the game's rules (mod-extractor's
 * `addableMods`), each in turn and in order: a rare made magic keeps its first prefix and its first suffix, a lower
 * item level drops the mods above it, a normal item none.
 */
export function fittingMods(source: ItemSource, item: Item, pick: ItemsPick): PickedMod[] {
  const kept: PickedMod[] = [];

  if (pick.rarity === 'normal') {
    return kept;
  }

  for (const mod of knownMods(source, pick.mods)) {
    if (addableMods(item, source.mods, kept.map(({ id }) => id), { rarity: pick.rarity, itemLevel: pick.itemLevel }).includes(mod.id)) {
      kept.push(mod);
    }
  }

  return kept;
}
