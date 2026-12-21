import { pickStatDescriptions, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { jewelProblem, newItem, socketProblem, withAugments, withJewels, withQuality } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { Item } from '@poe2-toolkit/item-extractor';
import type { Mod } from '@poe2-toolkit/mod-extractor';
import { addableMods, gameTier } from '@poe2-toolkit/mod-extractor/rolls';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { instanceData, itemInstanceInput } from '@poe2-toolkit/tooltip-core';
import type { TooltipInput } from '@poe2-toolkit/tooltip-core';
import type { ItemSource } from '../data/itemBundle';
import type { RuneSource } from '../data/runeBundle';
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

/** A jewel of a base as the sheet puts it in a jewel socket: rare, without mods. */
export function jewelOf(base: string): ItemInstance {
  return { base, rarity: 'rare', sockets: [] };
}

/**
 * The pick as item-core's item: a base of gear with as many sockets as the base rolls (`newItem`), the quality it takes
 * (`withQuality`) and, once the augments load, those the pick names where the game's rules let them in (`withAugments`:
 * Cadigan's Epiphany destroys the sockets of gloves to make a jewel socket), then the jewels it names in the jewel
 * sockets they go in (`withJewels`). Null for no pick, a name the data lacks and what takes no mods (a unique: its base
 * is unknown).
 */
export function itemInstanceOf(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): ItemInstance | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;

  if (item === null || !craftable(item)) {
    return null;
  }

  const data = { items: source.items, augments: runes ?? {}, mods: source.mods };
  const made = withQuality(data, newItem(data, pick.item!, pick.rarity), pick.quality);

  return runes === null ? made : withJewels(data, withAugments(data, made, pick.sockets), pick.jewels.map((base) => (base === null ? null : jewelOf(base))));
}

/** The augments that go in the item's socket at `index` by item-core's `socketProblem` (the game's rules), in runes.json's order. */
export function socketOptions(source: ItemSource, runes: RuneData, item: ItemInstance, index: number): string[] {
  return Object.keys(runes).filter((name) => socketProblem({ items: source.items, augments: runes }, item, index, name) === null);
}

/** The jewels that go in the item's jewel socket at `index` by item-core's `jewelProblem` (the game's rules), by base, in items.json's order. */
export function jewelOptions(source: ItemSource, runes: RuneData, item: ItemInstance, index: number): string[] {
  return Object.keys(source.items).filter((base) => jewelProblem({ items: source.items, augments: runes, mods: source.mods }, item, index, jewelOf(base)) === null);
}

/** The picked mods the data has: a key from an older extract, or a typo in the URL, is left out. */
export function knownMods(source: ItemSource, mods: readonly PickedMod[]): PickedMod[] {
  return mods.filter(({ id, values }) => Object.hasOwn(source.mods, id) && source.mods[id]!.rolls.length === values.length);
}

/**
 * What buildTooltip is given for the pick: item-core's item with the mods put on it, as tooltip-core's
 * `itemInstanceInput` makes it (a unique or what takes no mods, its entry alone), with only the mods it names and has
 * and the description blocks their stats need (picked with ggpk's `pickStatDescriptions`, so the panel shows them, not
 * the whole files), the item level, the advanced view and the ladders it counts tiers over. Null for a name the data
 * lacks.
 */
export function itemInput(source: ItemSource, pick: ItemsPick, runes: RuneSource | null = null): ItemInput | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;

  if (item === null) {
    return null;
  }

  const explicits = pick.rarity === 'normal' ? [] : knownMods(source, pick.mods);
  const ids = [...item.implicits, ...explicits.map(({ id }) => id)];
  const mods = Object.fromEntries(ids.flatMap((id) => (Object.hasOwn(source.mods, id) ? [[id, source.mods[id]!]] : [])));
  const stats = Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat));
  const descriptions = pickStatDescriptions(statIndexOf(source.descriptions), stats);
  // item-core's item: the quality it keeps to what the base takes, the augments in its sockets, the mods put on it.
  const instance = itemInstanceOf(source, pick, runes?.runes ?? null);
  // An item: the records it reads, tooltip-core's instanceData, its augments' lines summed with its mods by both
  // description files.
  const made =
    instance === null
      ? // What takes no mods (a unique, a base of no gear) still takes the quality its base does, as the chip sets it.
        { kind: 'item' as const, name: pick.item!, item, mods, descriptions, ...(pick.quality > 0 && qualityOf(item) > 0 && { quality: pick.quality }) }
      : itemInstanceInput(
          instanceData(
            {
              items: source.items,
              augments: runes?.runes ?? {},
              mods: source.mods,
              descriptions: runes === null ? source.descriptions : [source.descriptions, runes.descriptions],
            },
            [{ ...instance, explicits }],
          ),
          { ...instance, explicits },
        )!;

  return { ...made, modLadders: source.ladders, itemLevel: pick.itemLevel, ...(pick.advanced && { advanced: true }) };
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

/** The mod with each roll at the top of its range: what a mod picked by hand starts at. */
export function topMod(id: string, mod: Mod): PickedMod {
  return { id, values: mod.rolls.map(({ max }) => max) };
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
