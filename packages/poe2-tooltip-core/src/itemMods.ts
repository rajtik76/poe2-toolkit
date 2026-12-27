/**
 * An item's mods as the tooltip reads them: each looked up by its key, with the values it rolled, and every rolled
 * value summed by stat, as the game sums the stats of an item's mods before it writes or applies them.
 */

import { isDesecrated } from '@poe2-toolkit/mod-extractor/rolls';

import type { ItemTooltipInput, TooltipItemMod, TooltipMod, TooltipModMarks, TooltipQualityType } from './types.js';

/** A mod of the item, looked up, with its values, one per roll. */
export interface ItemMod {
  id: string;
  mod: TooltipMod;
  /** The values it was given; a mod whose every roll is fixed has its own; `null` for a range not rolled, and for a mod with no rolls. */
  values: readonly number[] | null;
  /** The values as it rolled them, before the item's quality raised them: what the advanced view shows. */
  given: readonly number[] | null;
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

/**
 * A mod's values raised by the item's kind of quality, a percent for each of it, rounded towards zero as Path of Building
 * does (`ItemTools.lua`, `formatValue`): +162 to maximum Mana at 4% is +168. A value the game never scales stays.
 */
function raised(mod: TooltipMod, values: readonly number[], quality: number): readonly number[] {
  // Multiplied before it is divided: the product of two whole numbers has no rounding error to push it under a whole one.
  return values.map((value, i) => (mod.rolls[i]!.scalable === false ? value : Math.trunc((value * (100 + quality)) / 100)));
}

/**
 * Whether the kind of quality raises the mod: one of its tags is the mod's.
 *
 * @throws for a mod without `tagIds` (mod data from before them): its value would show unraised without a word.
 */
function raises(type: TooltipQualityType, id: string, { tagIds }: TooltipMod): boolean {
  if (tagIds === undefined) {
    throw new Error(`mod "${id}" has no tagIds, which the item's kind of quality is read by`);
  }

  return type.tags.some((tag) => tagIds.includes(tag));
}

/**
 * The item's mods, looked up in `mods`, and their text lines apart. The implicits are the base's own (`item.implicits`)
 * when the input names none. Those the item's kind of quality names have their values raised by it.
 *
 * @throws when a mod is not in `mods`, or is given another number of values or ranges than it has rolls, or has no
 * `tagIds` on an item of a kind of quality.
 */
export function itemMods({ item, mods, implicits, explicits = [], enchants = [], quality = 0, qualityType }: ItemModsInput): ItemMods {
  // No kind of quality for an enchantment: whether one raises it is not known.
  const lookUp = (kind: 'implicits' | 'explicits' | null) => (entry: ModEntry): ItemMod => {
    const input: Exclude<ModEntry, string> = typeof entry === 'string' ? { id: entry } : entry;
    const { id } = input;
    // An implicit and an enchantment have no marks.
    const { fractured = false, crafted = false, desecrated = false }: TooltipModMarks = kind === 'explicits' ? input : {};
    const values = input.values ?? null;
    const ranges = input.ranges ?? null;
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

    const given = values ?? fixed;
    const raise = qualityType !== undefined && kind !== null && qualityType[kind] && quality > 0 && given !== null && raises(qualityType, id, mod);

    return { id, mod, values: raise ? raised(mod, given, quality) : given, given, rolled: values !== null || raise, ranges, fractured, crafted, desecrated: desecrated || (kind === 'explicits' && isDesecrated({ domain: mod.domain ?? '' })) };
  };
  const isText = (entry: TooltipItemMod): entry is { text: string } => typeof entry !== 'string' && 'text' in entry;
  const isMod = (entry: TooltipItemMod): entry is ModEntry => !isText(entry);
  const own = implicits ?? item.implicits ?? [];

  return {
    implicits: own.filter(isMod).map(lookUp('implicits')),
    explicits: explicits.filter(isMod).map(lookUp('explicits')),
    enchants: enchants.filter(isMod).map(lookUp(null)),
    implicitTexts: own.filter(isText).map(({ text }) => text),
    explicitTexts: explicits.filter(isText).map(({ text }) => text),
    enchantTexts: enchants.filter(isText).map(({ text }) => text),
  };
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
