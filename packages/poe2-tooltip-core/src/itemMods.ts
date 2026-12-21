/**
 * An item's mods as the tooltip reads them: each looked up by its key, with the values it rolled, and every rolled
 * value summed by stat, as the game sums the stats of an item's mods before it writes or applies them.
 */

import type { ItemTooltipInput, TooltipItemMod, TooltipMod } from './types.js';

/** A mod of the item, looked up, with its values, one per roll. */
export interface ItemMod {
  id: string;
  mod: TooltipMod;
  /** The values it was given; a mod whose every roll is fixed has its own; `null` for a range not rolled, and for a mod with no rolls. */
  values: readonly number[] | null;
  /** Whether it was given values, as against a mod with nothing to roll. */
  rolled: boolean;
  /** Its ranges, one `[min, max]` per roll, where they are not the mod's own (a unique's); `null` for the mod's. */
  ranges: readonly (readonly [number, number])[] | null;
}

/** The item's implicit and explicit mods, looked up, and the lines of each no mod of the data has. */
export interface ItemMods {
  implicits: ItemMod[];
  explicits: ItemMod[];
  implicitTexts: string[];
  explicitTexts: string[];
}

/** A mod of the input, as against a text line. */
type ModEntry = Exclude<TooltipItemMod, { text: string }>;

/** What {@link itemMods} reads of the input. */
export type ItemModsInput = Pick<ItemTooltipInput, 'item' | 'mods' | 'implicits' | 'explicits'>;

/**
 * The item's mods, looked up in `mods`, and their text lines apart. The implicits are the base's own (`item.implicits`)
 * when the input names none.
 *
 * @throws when a mod is not in `mods`, or is given another number of values or ranges than it has rolls.
 */
export function itemMods({ item, mods, implicits, explicits = [] }: ItemModsInput): ItemMods {
  const lookUp = (entry: ModEntry): ItemMod => {
    const { id, values = null } = typeof entry === 'string' ? { id: entry } : entry;
    const ranges = typeof entry !== 'string' && 'ranges' in entry ? entry.ranges : null;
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

    return { id, mod, values: values ?? fixed, rolled: values !== null, ranges };
  };
  const isText = (entry: TooltipItemMod): entry is { text: string } => typeof entry !== 'string' && 'text' in entry;
  const isMod = (entry: TooltipItemMod): entry is ModEntry => !isText(entry);
  const own = implicits ?? item.implicits ?? [];

  return {
    implicits: own.filter(isMod).map(lookUp),
    explicits: explicits.filter(isMod).map(lookUp),
    implicitTexts: own.filter(isText).map(({ text }) => text),
    explicitTexts: explicits.filter(isText).map(({ text }) => text),
  };
}

/** The rolled values of `mods` summed by stat, in the order the stats first come. A mod without values adds none. */
export function statTotals(mods: readonly ItemMod[]): Map<string, number> {
  const totals = new Map<string, number>();

  for (const { mod, values } of mods) {
    mod.rolls.forEach((roll, i) => {
      if (values !== null) {
        totals.set(roll.stat, (totals.get(roll.stat) ?? 0) + values[i]!);
      }
    });
  }

  return totals;
}
