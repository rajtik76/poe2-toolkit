/** How far the values of a modifier may lie from its rolls. */

import type { CoreMod, UniqueModLine } from './types.js';

/**
 * What sanctifying multiplies each value of a modifier by, at most and at least: the game's own words
 * (`KeywordPopups` `Sanctified`): "multiply the values of an items modifiers by a random value ranging from 78% to 122%
 * for each modifier".
 */
const SANCTIFIED = { least: 0.78, most: 1.22 } as const;

/**
 * A roll's range as far as sanctifying takes it either way (a negative roll's too), rounded out. A corruption does the same
 * to the explicit mods of some uniques, a fixed value too, which no text of the game says: seen on players' items (#156).
 */
export function sanctifiedRange([min, max]: readonly [number, number]): [number, number] {
  return [Math.floor(Math.min(min * SANCTIFIED.least, min * SANCTIFIED.most)), Math.ceil(Math.max(max * SANCTIFIED.least, max * SANCTIFIED.most))];
}

/**
 * A roll's range on an item whose mods are multiplied (sanctified, or a unique's explicits by a corruption):
 * {@link sanctifiedRange} of it for an amount. A value that stands for a name or a passive is no amount, and keeps its range.
 */
export function multipliedRange(roll: Pick<CoreMod['rolls'][number], 'named' | 'passive'>, range: readonly [number, number]): readonly [number, number] {
  return roll.named === true || roll.passive === true ? range : sanctifiedRange(range);
}

/** Each roll's range: a unique line's own, else the mod's; with `multiplied`, as far as {@link multipliedRange} takes it. */
export function rangesOf(mod: CoreMod, line: UniqueModLine | undefined, multiplied: boolean): readonly (readonly [number, number])[] {
  const ranges = line?.rolls ?? mod.rolls.map((roll) => [roll.min, roll.max] as const);

  // As many ranges as the mod has rolls: a definition with another count is refused before.
  return multiplied ? ranges.map((range, roll) => multipliedRange(mod.rolls[roll]!, range)) : ranges;
}
