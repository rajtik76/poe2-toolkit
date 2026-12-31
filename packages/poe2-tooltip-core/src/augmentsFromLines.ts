/**
 * The augments in an item's sockets, read back from its augment lines as the game's copied item text (Ctrl+C) gives
 * them: the text names no augment, only the lines they add, each marked "(rune)", summed. As Path of Building's
 * `findRuneCombination` does, it searches the augments that go in the item for the combinations whose lines, summed as
 * the tooltip sums them, are those lines.
 */

import { renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';
import { heldProblem, socketedAugments } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';

import { socketedStats } from './augmentTooltip.js';
import { itemInstanceInput } from './instanceInput.js';
import type { ItemInstanceData } from './instanceInput.js';
import { itemMods, statTotals } from './itemMods.js';
import { resolveItem } from './resolvedItem.js';

/** The marker the copied text puts after an augment's line. */
const RUNE_MARKER = /\s*\(rune\)\s*$/;

/** A number of a line, with its sign: what the template takes out. */
const NUMBER = /[+-]?\d+(?:\.\d+)?/g;

/** A line as it is compared: its marker taken off, its spaces trimmed. */
function normal(line: string): string {
  return line.replace(RUNE_MARKER, '').trim();
}

/** A line with its numbers taken out: the lines of one stat share it, whatever they add up to. */
function template(line: string): string {
  return line.replace(NUMBER, '#');
}

/** The numbers of a line, as their sizes. */
function numbers(line: string): number[] {
  return [...line.matchAll(NUMBER)].map(([number]) => Math.abs(Number(number)));
}

/** The stats of the item's own mods, summed, their values raised as its tooltip raises them: what raises its augments. */
function ownStats(data: ItemInstanceData, item: ItemInstance): Map<string, number> {
  const input = itemInstanceInput(data, item);

  if (input === null) {
    return new Map();
  }

  const { implicits, explicits, enchants } = itemMods(resolveItem(input));

  return statTotals([...implicits, ...explicits, ...enchants]);
}

/**
 * The lines of the augments in the item's sockets as the item's tooltip writes them without the character's bonded
 * ones: their stats for the item's slots, raised by its mods that raise them (`own`, {@link ownStats}), summed by stat, in
 * the descriptions' order, a line of several rows split into them. `null` where a stat has no description, or an augment no stats (rune-extractor from before `effectStats`).
 */
function linesOf(data: ItemInstanceData, index: StatIndex, own: ReadonlyMap<string, number>, item: ItemInstance): string[] | null {
  const { augments } = socketedAugments(data, item);

  const totals = new Map<string, number>();

  for (const { id, slots } of augments) {
    // Its candidates are the data's own.
    const augment = data.augments[id]!;

    if (augment.effectStats === undefined) {
      return null;
    }

    for (const { stat, value } of socketedStats(augment, augment.effectStats, slots, own)) {
      totals.set(stat, (totals.get(stat) ?? 0) + value);
    }
  }

  const written = renderBlock(index, [...totals.keys()], [...totals.values()], { descriptionOrder: true });

  return written.unresolved.length > 0 ? null : written.lines.flatMap((line) => line.split('\n')).map((line) => line.trim());
}

/** Whether two lists hold the same lines, in any order. */
function sameLines(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && [...a].sort().join('\n') === [...b].sort().join('\n');
}

/**
 * Every way to fill the item's augment sockets that makes its augment lines (`lines`, the "(rune)" lines of its copied
 * text, the marker kept or not), each the item's `sockets` filled: the augments in socket order, the rest empty. The
 * game's text keeps no order of the sockets, so each answer is a set put in socket order, by id. Fewest augments
 * first, then by id: one answer where one combination fits, every one where several do (two Lesser Runes may sum as
 * one Greater), none where none does. Each augment is one the item can hold by item-core's `heldProblem` (its slots,
 * a unique, its limit; one that goes in no corrupted item may have gone in before), the item's own taken out first.
 *
 * A candidate is an augment whose own lines, alone in the item, are all lines of `lines` in kind (their numbers aside);
 * the search stops a combination once a line of it adds up past the line given, so it does not find a combination where
 * one augment lowers what another raises.
 * @throws When `data` has no `descriptions` (rune-extractor's), which write the lines, and as `buildTooltip` does for a
 * mod or a kind of quality of the item the data does not have.
 */
export function augmentsFromLines(data: ItemInstanceData, item: ItemInstance, lines: readonly string[]): (string | null)[][] {
  if (data.descriptions === undefined) {
    throw new Error("augmentsFromLines needs the augments' descriptions (rune-extractor's)");
  }

  const index = statIndexOf(data.descriptions);
  const empty: ItemInstance = { ...item, sockets: item.sockets.map(() => null) };
  const own = ownStats(data, empty);
  const sockets = empty.sockets.length;
  const target = lines.map(normal).filter((line) => line !== '');
  const kinds = new Map<string, number[][]>();

  for (const line of target) {
    kinds.set(template(line), [...(kinds.get(template(line)) ?? []), numbers(line)]);
  }

  const filled = (names: readonly string[]): ItemInstance => ({ ...empty, sockets: empty.sockets.map((_, at) => names[at] ?? null) });
  // Within what the lines give: each line of a kind they have, its numbers no larger than one line of that kind's.
  const within = (written: readonly string[]): boolean =>
    written.every((line) => (kinds.get(template(line)) ?? []).some((given) => numbers(line).every((number, at) => number <= given[at]!)));
  const candidates =
    sockets === 0
      ? []
      : Object.keys(data.augments)
          .filter((name) => heldProblem(data, empty, 0, name) === null)
          .filter((name) => {
            const alone = linesOf(data, index, own, filled([name]));

            return alone !== null && alone.length > 0 && within(alone);
          })
          .sort();
  const found: string[][] = target.length === 0 ? [[]] : [];
  // Each combination once: the augments in the order of the candidates, one after another in the sockets.
  const search = (from: number, picked: readonly string[]): void => {
    for (let at = from; at < candidates.length && picked.length < sockets; at += 1) {
      const names = [...picked, candidates[at]!];
      // Every candidate's stats are written alone, so they are together.
      const written = linesOf(data, index, own, filled(names))!;

      if (!within(written) || heldProblem(data, filled(picked), picked.length, candidates[at]!) !== null) {
        continue;
      }

      if (sameLines(written, target)) {
        found.push(names);
      }

      search(at, names);
    }
  };

  if (target.length > 0) {
    search(0, []);
  }

  return found
    .sort((a, b) => a.length - b.length || a.join('\n').localeCompare(b.join('\n')))
    .map((names) => [...filled(names).sockets]);
}
