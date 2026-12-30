/**
 * What raises the values of an item's mods: its kind of quality (a Catalyst's) and those of its mods that raise others
 * ("increased Explicit Resistance Modifier magnitudes"). The percents of all that raise one mod add up.
 */

import type { ModRaise, RaisableMod } from './types.js';

/** Something of the item that raises its mods' values, and by how many percent. */
export interface ActiveRaise extends ModRaise {
  percent: number;
}

/**
 * A rolled value raised by `percent`, rounded towards zero as the game does: +36% to Fire Resistance at 41% is +50%. A
 * value the game never scales (`scalable: false`) stays.
 */
export function raisedValue({ scalable }: { scalable?: false }, value: number, percent: number): number {
  // Multiplied before it is divided: the product of two whole numbers has no rounding error to push it under a whole one.
  return scalable === false ? value : Math.trunc((value * (100 + percent)) / 100);
}

/**
 * What raises the mods of an item: its kind of quality at its `percent`, and each value of its mods that raises others.
 * `values` of a mod are as rolled, `null` for one not rolled, which raises nothing.
 */
export function modRaises(mods: readonly { mod: RaisableMod; values: readonly (number | null)[] | null }[], quality?: ActiveRaise): ActiveRaise[] {
  return [
    ...(quality !== undefined ? [quality] : []),
    ...mods.flatMap(({ mod, values }) =>
      mod.rolls.flatMap(({ raises }, i): ActiveRaise[] => {
        const percent = values?.[i] ?? null;

        return raises === undefined || percent === null ? [] : [{ ...raises, percent }];
      }),
    ),
  ].filter(({ percent }) => percent !== 0);
}

/**
 * Whether it raises the mod: one of its tags is the mod's, or it names none, and the mod is a prefix or a suffix where
 * it asks for one.
 *
 * @throws for a mod without `tagIds` (mod data from before them): its value would show unraised without a word.
 */
function raises({ tags, generationType }: ModRaise, id: string, mod: RaisableMod): boolean {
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

/**
 * By how many percent a mod of the item is raised, an implicit or an explicit: what raises it added up, 20% of quality
 * and 21% of a mod are 41%. Nothing raises an enchantment: whether a kind of quality does is not known, and the mods
 * name implicits and explicits.
 *
 * @throws for a mod without `tagIds` where something raises mods by them.
 */
export function modIncrease(active: readonly ActiveRaise[], kind: 'implicits' | 'explicits', id: string, mod: RaisableMod): number {
  return active.reduce((sum, one) => (one[kind] && raises(one, id, mod) ? sum + one.percent : sum), 0);
}
