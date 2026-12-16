/**
 * An item's mods as the tooltip reads them: each looked up by its key, with the values it rolled, and every rolled
 * value summed by stat, as the game sums the stats of an item's mods before it writes or applies them.
 */

import type { ItemTooltipInput, TooltipMod } from './types.js';

/** A mod of the item, looked up, with its values, one per roll. */
export interface ItemMod {
  id: string;
  mod: TooltipMod;
  /** The values it was given; a mod whose every roll is fixed has its own; `null` for a range not rolled, and for a mod with no rolls. */
  values: readonly number[] | null;
  /** Whether it was given values, as against a mod with nothing to roll. */
  rolled: boolean;
}

/** The item's implicit and explicit mods, looked up. */
export interface ItemMods {
  implicits: ItemMod[];
  explicits: ItemMod[];
}

/** What {@link itemMods} reads of the input. */
export type ItemModsInput = Pick<ItemTooltipInput, 'item' | 'mods' | 'implicits' | 'explicits'>;

/**
 * The item's mods, looked up in `mods`. The implicits are the base's own (`item.implicits`) when the input names none.
 *
 * @throws when a mod is not in `mods`, or is given another number of values than it has rolls.
 */
export function itemMods({ item, mods, implicits, explicits = [] }: ItemModsInput): ItemMods {
  const lookUp = (entry: string | { id: string; values?: readonly number[] }): ItemMod => {
    const { id, values = null } = typeof entry === 'string' ? { id: entry } : entry;
    // Own keys only: an id like "constructor" must not find the object's prototype.
    const mod = Object.hasOwn(mods, id) ? mods[id] : undefined;

    if (!mod) {
      throw new Error(`no mod "${id}"`);
    }

    if (values !== null && values.length !== mod.rolls.length) {
      throw new Error(`mod "${id}" has ${mod.rolls.length} rolls, given ${values.length} values`);
    }

    // A mod with nothing to roll has its values already: a ring's "Adds 1 to 4 Physical Damage to Attacks".
    // A mod with no rolls at all is text only: its own line shows.
    const fixed = mod.rolls.length > 0 && mod.rolls.every((roll) => roll.min === roll.max) ? mod.rolls.map((roll) => roll.min) : null;

    return { id, mod, values: values ?? fixed, rolled: values !== null };
  };

  return { implicits: (implicits ?? item.implicits ?? []).map(lookUp), explicits: explicits.map(lookUp) };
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
