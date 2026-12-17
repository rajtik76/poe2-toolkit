import { renderBlock, renderRange, shownValues, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatDescriptions } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { Item, ItemData } from '@poe2-toolkit/item-extractor';
import type { Mod, ModLadders } from '@poe2-toolkit/mod-extractor';
import { canRoll, gameTier, spawnWeight } from '@poe2-toolkit/mod-extractor/rolls';
import { rawModValues } from '@poe2-toolkit/mod-extractor/values';

/** The value of each roll: the one picked where it is in the roll's range, else the top of the range. */
export function rollOf(mod: Mod, roll: readonly number[]): number[] {
  return mod.rolls.map(({ min, max }, i) => {
    const value = roll[i];

    return value !== undefined && value >= Math.min(min, max) && value <= Math.max(min, max) ? value : max;
  });
}

/** A mod's lines as the stat descriptions write them, and the way back from the numbers they show to its raw values. */
export interface ModLines {
  /** renderRange over each roll's range: "+(10-14) to maximum Mana". */
  range: string[];
  /** renderBlock at the roll: "+12 to maximum Mana". */
  rolled: string[];
  /** shownValues at the roll: the number each roll's line prints. */
  shown: (number | null)[];
  /** rawModValues from those numbers and lines: the roll again, as a tooltip read back stores it. */
  raw: (number | null)[];
  /** `range` with the game's keyword links kept (`markup: true`), what the game's text is drawn from. */
  rangeMarkup: string[];
  /** `rolled` with the game's keyword links kept. */
  rolledMarkup: string[];
}

export function modLines(descriptions: StatDescriptions, mod: Mod, values: readonly number[]): ModLines {
  const index = statIndexOf(descriptions);
  const stats = mod.rolls.map((roll) => roll.stat);
  const rolled = renderBlock(index, stats, [...values]).lines;
  const shown = shownValues(index, stats, [...values]);
  const range = (markup: boolean) =>
    renderRange(
      index,
      stats,
      mod.rolls.map((roll) => roll.min),
      mod.rolls.map((roll) => roll.max),
      { markup },
    ).lines;

  return {
    range: range(false),
    rolled,
    shown,
    raw: rawModValues(index, mod, shown, rolled),
    rangeMarkup: range(true),
    rolledMarkup: renderBlock(index, stats, [...values], { markup: true }).lines,
  };
}

/** The bases the mod rolls on (mod-extractor's canRoll: its domain, its first matching spawn weight), by name. */
export function fittingBases(items: ItemData, mod: Mod): string[] {
  return Object.keys(items)
    .filter((name) => canRoll(items[name]!, mod))
    .sort((a, b) => a.localeCompare(b));
}

/** The mod on a base: the weight it rolls with there, and the tier the game's advanced tooltip shows (T1 the best). */
export interface ModOnBase {
  base: string;
  spawnWeight: number;
  gameTier: number | null;
}

export function modOnBase(name: string, item: Item, ladders: ModLadders, id: string, mod: Mod): ModOnBase {
  return { base: name, spawnWeight: spawnWeight(item, mod), gameTier: gameTier(item, ladders, id) };
}
