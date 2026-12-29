/**
 * An item's mods as the tooltip reads them: each looked up by its key, with the values it rolled, and every rolled
 * value summed by stat, as the game sums the stats of an item's mods before it writes or applies them.
 */

import { inUnit } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { ValueUnit } from '@poe2-toolkit/ggpk/stat-descriptions';
import { isDesecrated } from '@poe2-toolkit/mod-extractor/rolls';

import type { ItemTooltipInput, TooltipItemMod, TooltipMod, TooltipModMarks, TooltipModRaise } from './types.js';

/** A mod of the item, looked up, with its values, one per roll. */
export interface ItemMod {
  id: string;
  mod: TooltipMod;
  /** The values it was given; a mod whose every roll is fixed has its own; `null` for a range not rolled, and for a mod with no rolls. */
  values: readonly number[] | null;
  /** The values as it rolled them, before the item's quality or another mod raised them: what the advanced view shows. */
  given: readonly number[] | null;
  /** By how many percent `values` are raised over `given`: 0 where nothing raises them. */
  increase: number;
  /** Whether it was given values or its own were raised, as against a mod with nothing to roll. */
  rolled: boolean;
  /** Its ranges, one `[min, max]` per roll, where they are not the mod's own (a unique's); `null` for the mod's. */
  ranges: readonly (readonly [number, number])[] | null;
  fractured: boolean;
  crafted: boolean;
  /** Marked so, or of the desecrated pool. */
  desecrated: boolean;
}

/** The item's implicit and explicit mods and its enchantments, looked up, and the lines of each no mod of the data has. */
export interface ItemMods {
  implicits: ItemMod[];
  explicits: ItemMod[];
  enchants: ItemMod[];
  implicitTexts: string[];
  explicitTexts: string[];
  enchantTexts: string[];
}

/** A mod of the input, as against a text line. */
type ModEntry = Exclude<TooltipItemMod, { text: string }>;

/** What {@link itemMods} reads of the input. */
export type ItemModsInput = Pick<ItemTooltipInput, 'item' | 'mods' | 'implicits' | 'explicits' | 'enchants' | 'quality' | 'qualityType'>;

/** Something of the item that raises its mods' values: its kind of quality, or a mod of it. */
interface Raise extends TooltipModRaise {
  percent: number;
}

/** What {@link rolledValues} reads of a roll: mod-extractor's whole, or a unique's own range in place of its ends. */
export interface RaisedRoll {
  min: number;
  max: number;
  /** `false` for a value the game never scales (mod-extractor's): nothing raises it. */
  scalable?: false;
  /** How its line writes the raw value (mod-extractor's): without it, as it is. */
  unit?: ValueUnit | null;
}

/**
 * A rolled value raised by `percent`, rounded towards zero as the game does: +36% to Fire Resistance at 41% is +50%. A
 * value the game never scales stays.
 */
function raisedValue({ scalable }: Pick<RaisedRoll, 'scalable'>, value: number, percent: number): number {
  // Multiplied before it is divided: the product of two whole numbers has no rounding error to push it under a whole one.
  return scalable === false ? value : Math.trunc((value * (100 + percent)) / 100);
}

/**
 * The values a roll may have had for an item to show `shown` at `percent` ({@link itemModIncreases}), low to high: every
 * whole number of its range that is raised to it. None where no roll gives it: the value is of another mod, percent or
 * version of the game. `shown` is the number the item's line shows, 8.53 for a leech whose `unit` is hundredths; a line
 * that rounds may leave several.
 *
 * A range that crosses zero is worded by its sign: -20 of a roll of -30 to 30 reads "20% reduced", 20 reads "20%
 * increased". The number alone does not say which, so give it there with the sign of the wording the high end has: -20 for
 * the "reduced" line.
 *
 * @throws for a roll whose line writes its value by a rule that is no unit (`unit: null`).
 */
export function rolledValues(roll: RaisedRoll, shown: number, percent: number): number[] {
  const { unit } = roll;

  if (unit === null) {
    throw new Error('the line of the roll writes its value by a rule that is no unit: render it to read it back');
  }

  const low = Math.min(roll.min, roll.max);
  const length = Math.abs(roll.max - roll.min) + 1;

  return Array.from({ length }, (_, i) => low + i).filter((value) => {
    const now = raisedValue(roll, value, percent);

    return (unit === undefined ? now : inUnit(unit, now)) === shown;
  });
}

/**
 * Whether it raises the mod: one of its tags is the mod's, or it names none, and the mod is a prefix or a suffix where
 * it asks for one.
 *
 * @throws for a mod without `tagIds` (mod data from before them): its value would show unraised without a word.
 */
function raises({ tags, generationType }: TooltipModRaise, id: string, mod: TooltipMod): boolean {
  if (generationType !== undefined && mod.generationType !== generationType) {
    return false;
  }

  if (tags.length === 0) {
    return true;
  }

  const { tagIds } = mod;

  if (tagIds === undefined) {
    throw new Error(`mod "${id}" has no tagIds, which what raises it is read by`);
  }

  return tags.some((tag) => tagIds.includes(tag));
}

/** What raises the item's mods: its kind of quality, and each value of its mods that raises others. */
function raisesOf(mods: readonly ItemMod[], { quality = 0, qualityType }: ItemModsInput): Raise[] {
  return [
    ...(qualityType !== undefined ? [{ ...qualityType, percent: quality }] : []),
    ...mods.flatMap(({ mod, given }) => mod.rolls.flatMap((roll, i): Raise[] => (roll.raises === undefined || given === null ? [] : [{ ...roll.raises, percent: given[i]! }]))),
  ].filter(({ percent }) => percent !== 0);
}

const isText = (entry: TooltipItemMod): entry is { text: string } => typeof entry !== 'string' && 'text' in entry;
const isMod = (entry: TooltipItemMod): entry is ModEntry => !isText(entry);

/** The item's implicits as given: the base's own where the input names none. */
function implicitsOf({ item, implicits }: ItemModsInput): readonly TooltipItemMod[] {
  return implicits ?? item.implicits ?? [];
}

/** Where an item has a mod. */
type ModKind = 'implicits' | 'explicits' | 'enchants';

/**
 * A mod of the input, looked up in `mods`, its values as given: nothing raises them yet.
 *
 * @throws when it is not in `mods`, or is given another number of values or ranges than it has rolls.
 */
export function lookUpMod(mods: ItemModsInput['mods'], kind: ModKind, entry: ModEntry): ItemMod {
  const given: Exclude<ModEntry, string> = typeof entry === 'string' ? { id: entry } : entry;
  const { id } = given;
  // An implicit and an enchantment have no marks.
  const { fractured = false, crafted = false, desecrated = false }: TooltipModMarks = kind === 'explicits' ? given : {};
  const values = given.values ?? null;
  const ranges = given.ranges ?? null;
  // Own keys only: an id like "constructor" must not find the object's prototype.
  const mod = Object.hasOwn(mods, id) ? mods[id] : undefined;

  if (!mod) {
    throw new Error(`no mod "${id}"`);
  }

  if (values !== null && values.length !== mod.rolls.length) {
    throw new Error(`mod "${id}" has ${mod.rolls.length} rolls, given ${values.length} values`);
  }

  if (ranges !== null && ranges.length !== mod.rolls.length) {
    throw new Error(`mod "${id}" has ${mod.rolls.length} rolls, given ${ranges.length} ranges`);
  }

  // A mod with nothing to roll has its values already: a ring's "Adds 1 to 4 Physical Damage to Attacks".
  // A mod with no rolls at all is text only: its own line shows.
  const fixed = mod.rolls.length > 0 && mod.rolls.every((roll) => roll.min === roll.max) ? mod.rolls.map((roll) => roll.min) : null;
  const own = values ?? fixed;

  return { id, mod, values: own, given: own, increase: 0, rolled: values !== null, ranges, fractured, crafted, desecrated: desecrated || (kind === 'explicits' && isDesecrated({ domain: mod.domain ?? '' })) };
}

/**
 * The item's mods, looked up in `mods`, and their text lines apart. The implicits are the base's own (`item.implicits`)
 * when the input names none. Those the item's kind of quality or another of its mods names have their values raised:
 * what raises one adds up, 20% of quality and 21% of a mod raise it by 41%.
 *
 * @throws when a mod is not in `mods`, or is given another number of values or ranges than it has rolls, or has no
 * `tagIds` on an item with something that raises mods by them.
 */
export function itemMods(input: ItemModsInput): ItemMods {
  const { mods, explicits = [], enchants = [] } = input;
  const lookUp = (kind: ModKind) => (entry: ModEntry): ItemMod => lookUpMod(mods, kind, entry);
  const own = implicitsOf(input);
  const found = {
    implicits: own.filter(isMod).map(lookUp('implicits')),
    explicits: explicits.filter(isMod).map(lookUp('explicits')),
    enchants: enchants.filter(isMod).map(lookUp('enchants')),
  };
  const all = raisesOf([...found.implicits, ...found.explicits, ...found.enchants], input);
  const raise = (kind: 'implicits' | 'explicits') => (entry: ItemMod): ItemMod => {
    const { id, mod, given } = entry;
    const by = given === null ? [] : all.filter((one) => one[kind] && raises(one, id, mod));

    if (given === null || by.length === 0) {
      return entry;
    }

    const increase = by.reduce((sum, { percent }) => sum + percent, 0);

    const values = given.map((value, i) => raisedValue(mod.rolls[i]!, value, increase));

    // A fixed mod whose values stay the same still reads as its own line.
    return { ...entry, values, increase, rolled: entry.rolled || values.some((value, i) => value !== given[i]) };
  };

  return {
    implicits: found.implicits.map(raise('implicits')),
    explicits: found.explicits.map(raise('explicits')),
    // Nothing raises an enchantment: whether a kind of quality does is not known, and the mods name implicits and explicits.
    enchants: found.enchants,
    implicitTexts: own.filter(isText).map(({ text }) => text),
    explicitTexts: explicits.filter(isText).map(({ text }) => text),
    enchantTexts: enchants.filter(isText).map(({ text }) => text),
  };
}

/** By how many percent each mod of an item is raised, in the order the input has them. */
export interface ItemModIncreases {
  implicits: number[];
  explicits: number[];
}

/**
 * By how many percent the item raises the values of each of its implicits and explicits, one number per entry of the
 * input: its kind of quality and the mods that raise others ("increased Explicit Resistance Modifier magnitudes") added
 * up. `0` for one that nothing raises, a text line and a mod given no values. A value shown is
 * `trunc(rolled x (100 + percent) / 100)`, but one of a roll with `scalable: false` is as rolled: what turns a value
 * read off an item back into its roll. It is read by the mods and the values of those that raise others, so the values
 * of the rest may be the shown ones.
 *
 * @throws as `buildTooltip` does, on a mod that is not in `mods` or has another number of values than rolls.
 */
export function itemModIncreases(input: ItemModsInput): ItemModIncreases {
  const { implicits, explicits } = itemMods(input);
  const aligned = (entries: readonly TooltipItemMod[], found: readonly ItemMod[]): number[] => {
    const left = found.values();

    // One mod was found per entry that is not a text line, in the same order.
    return entries.map((entry) => (isText(entry) ? 0 : left.next().value!.increase));
  };

  return { implicits: aligned(implicitsOf(input), implicits), explicits: aligned(input.explicits ?? [], explicits) };
}

/**
 * The rolled values of `mods` summed by stat, in the order the stats first come. A mod without values adds what it does
 * not roll: a Molten Shortsword's implicit its 30% of the damage as fire, not how much faster its ignites burn.
 */
export function statTotals(mods: readonly ItemMod[]): Map<string, number> {
  const totals = new Map<string, number>();

  for (const { mod, values } of mods) {
    mod.rolls.forEach((roll, i) => {
      const value = values !== null ? values[i]! : roll.min === roll.max ? roll.min : null;

      if (value !== null) {
        totals.set(roll.stat, (totals.get(roll.stat) ?? 0) + value);
      }
    });
  }

  return totals;
}
