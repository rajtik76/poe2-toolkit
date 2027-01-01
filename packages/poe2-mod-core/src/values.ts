/**
 * A mod's raw values from the numbers its lines show: the way back from a tooltip to the data. Nothing here reads a
 * file, so a browser imports it as `@poe2-toolkit/mod-extractor/values`.
 */

import { renderBlock, shownValues } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';

/** What {@link rawModValues} reads of a mod: this package's `Mod` fits. */
export interface ValueMod {
  rolls: readonly { stat: string; min: number; max: number }[];
}

/** The widest range searched value by value; a wider one (a timeless jewel's seed, 79-30977) is searched near a guess. */
const SCAN_LIMIT = 2001;

/**
 * The values of a wide range worth trying for the number `wanted`, low to high. A line's handlers show a value as a
 * linear function of it on each side of zero (divided, negated, per minute to per second; "reduced" against
 * "increased" turns at zero), so each side's two ends give a guess, and the values around it, as wide as one shown step
 * covers, are tried. A side whose ends show the same number is tried at its first value.
 */
function nearGuess(low: number, high: number, wanted: number, shownAt: (value: number) => number | null): number[] {
  // A value of 0 shows no line, so no number: only the two sides of it.
  const sides = [
    [low, Math.min(high, -1)],
    [Math.max(low, 1), high],
  ].filter(([from, to]) => from! <= to!) as [number, number][];
  const tried = new Set<number>();

  for (const [from, to] of sides) {
    const ends = [shownAt(from), shownAt(to)];

    if (ends[0] == null || ends[1] == null) {
      continue;
    }

    const span = ends[1] - ends[0];
    const guess = span === 0 ? from : from + ((wanted - ends[0]) * (to - from)) / span;
    // As many values as one step of the shown number covers, on both sides of the guess.
    const reach = Math.ceil(span === 0 ? 1 : Math.abs((to - from) / span)) + 2;

    for (let value = Math.max(from, Math.floor(guess) - reach); value <= Math.min(to, Math.ceil(guess) + reach); value += 1) {
      tried.add(value);
    }
  }

  return [...tried].sort((a, b) => a - b);
}

/** Shown numbers are printed to six significant digits at most: a value that rounds to the same reads as equal. */
function same(a: number, b: number): boolean {
  return Number(a.toPrecision(6)) === Number(b.toPrecision(6));
}

/**
 * The raw value of each roll of `mod` that its line shows as the number given, parallel to its `rolls`: what a mod read
 * off a tooltip is stored as. `shown` holds the numbers as the line prints them ("1.5" Life Regenerated per second, a
 * "reduced" line's 10 for a raw -10), one per roll, `null` for a roll whose number is not known.
 *
 * Each roll's range is searched for the values its line shows as that number (`shownValues` of
 * `@poe2-toolkit/ggpk/stat-descriptions`, the stat descriptions' own handlers: `per_minute_to_per_second`,
 * `divide_by_one_hundred`, `negate`), the other rolls at the values found for them, at the top of their range before.
 * Where several values show the same number, a value whose line reads as one of `lines` (the mod's lines as the
 * tooltip has them, "10% reduced Movement Speed") is taken: the words tell -10 ("reduced") from 10 ("increased"). Else,
 * or where a handler rounds, the lowest; it shows as the number given all the same. `null` for a roll no value of its
 * range shows so, and for one with no number given.
 *
 * @param index - The stat descriptions the mods render with: `statIndexOf` of mod-extractor's `descriptions`.
 */
export function rawModValues(
  index: StatIndex | StatIndex[],
  mod: ValueMod,
  shown: readonly (number | null)[],
  lines: readonly string[] = [],
): (number | null)[] {
  const stats = mod.rolls.map((roll) => roll.stat);
  const values = mod.rolls.map((roll) => roll.max);
  const found: (number | null)[] = mod.rolls.map(() => null);

  // Twice: a line that shows two rolls picks its words by both, so the second pass reads each at the other's value.
  for (let pass = 0; pass < 2; pass += 1) {
    mod.rolls.forEach((roll, i) => {
      const wanted = shown[i] ?? null;

      if (wanted === null) {
        return;
      }

      const low = Math.ceil(Math.min(roll.min, roll.max));
      const high = Math.floor(Math.max(roll.min, roll.max));

      const shownAt = (value: number) => shownValues(index, stats, values.map((other, j) => (j === i ? value : other)))[i] ?? null;
      const tried = high - low + 1 <= SCAN_LIMIT ? Array.from({ length: high - low + 1 }, (_, k) => low + k) : nearGuess(low, high, wanted, shownAt);
      const matches = tried.filter((value) => {
        const shownAs = shownAt(value);

        return shownAs != null && same(shownAs, wanted);
      });

      const worded = matches.find((value) => renderBlock(index, stats, values.map((other, j) => (j === i ? value : other))).lines.some((line) => lines.includes(line)));

      found[i] = worded ?? matches[0] ?? null;
      values[i] = found[i] ?? values[i]!;
    });
  }

  return found;
}
