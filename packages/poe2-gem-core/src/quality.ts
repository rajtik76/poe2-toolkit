/**
 * A skill's quality bonus at any quality: the stats it adds and how the game words them, kept once per skill, and the
 * lines they make. No GGPK access: a page works the bonus out for the gem a player has.
 */

import { mergeRangeLine, mergeRolledLine, renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import type { StatDescriptions, StatIndex } from '@poe2-toolkit/ggpk/stat-descriptions';

/** The quality the game writes a bonus's range to, "44(0-40)%": a gem's maximum, whatever a corrupted one has. */
export const RANGE_QUALITY = 20;

/** A stat of the block a bonus is worded by. */
export interface QualityStat {
  id: string;
  /** What each percent of quality adds, in thousandths. 0 for a stat of the skill the line only reads beside the bonus. */
  permille: number;
}

/** A line of a skill's quality bonus in one of its stat sets as data, for {@link qualityLines}. A bonus on several sets has one for each. */
export interface QualityBonus {
  /** The stat set it is added to, and shown under the tab of: 0 the first, 1 the first of `additionalStatSets`, ... */
  set: number;
  /** The stats of its line, the bonus's own among them. */
  stats: QualityStat[];
  /**
   * The values the skill itself has of `stats`, parallel to them, each from `level` on until the next. Absent where it has
   * none at any level: the bonus is a line of its own.
   */
  own?: { level: number; values: number[] }[];
  /** The description block of the line. */
  descriptions: StatDescriptions;
}

/** A bonus at a quality, its lines as the game writes them, keyword links kept (`stripBbcode` takes them out). */
export interface QualityLines {
  /** As {@link QualityBonus.set}. */
  set: number;
  /** The bonus alone, its range to 20 quality beside it, as the game's advanced view (Alt) shows it: "Chains +2(0-2) times". */
  bonus: string[];
  /** The skill's own lines the bonus adds to: "Chains 8 times". Empty where it is a line of its own. */
  own: string[];
  /** What the skill shows in place of `own`, the bonus added: "Chains 10 times". */
  total: string[];
}

/** A stat keeps the integer part of its bonus, either sign: 23 quality of -50 is -1. */
const added = ({ permille }: QualityStat, quality: number): number => Math.trunc((permille * quality) / 1000);

const ids = (stats: readonly QualityStat[]): string[] => stats.map(({ id }) => id);

/**
 * The lines of a bonus alone. `ownFirst` words each by its value at the quality, 0 too, as the game does ("+0(0-1)
 * Targets"), else by its value at 20: also where the game has no line for the value ("+0(0-1) time"). A stat of the skill
 * beside it shows the skill's value (`own`).
 */
export function bonusLines(index: StatIndex | StatIndex[], stats: readonly QualityStat[], own: readonly number[], quality: number, ownFirst = false): string[] {
  return renderBlock(index, ids(stats), stats.map((stat, i) => (stat.permille === 0 ? own[i]! : added(stat, quality))), {
    quality: true,
    ...(ownFirst && { selectFirst: stats.map((stat) => added(stat, quality)) }),
    selectBy: stats.map((stat) => added(stat, RANGE_QUALITY)),
    markup: true,
  }).lines;
}

/** {@link bonusLines} from 0 to 20 quality, low to high: "Chains +(0-2) times". Both ends pick one wording, so as many lines. */
export function bonusRange(index: StatIndex | StatIndex[], stats: readonly QualityStat[], own: readonly number[]): string[] {
  const low = bonusLines(index, stats, own, 0);

  return bonusLines(index, stats, own, RANGE_QUALITY).map((line, i) => mergeRangeLine(low[i]!, line));
}

function linesOf({ set, stats, own = [], descriptions }: QualityBonus, level: number, quality: number): QualityLines {
  const index = statIndexOf(descriptions);
  const values = own.filter((step) => step.level <= level).at(-1)?.values ?? stats.map(() => 0);
  const shown = (add: number): string[] => renderBlock(index, ids(stats), stats.map((stat, i) => values[i]! + added(stat, add)), { markup: true }).lines;
  const alone = bonusLines(index, stats, values, quality, true);
  const range = bonusRange(index, stats, values);
  const before = shown(0);
  const after = shown(quality);
  // Some bonuses have a wording for quality alone, which the skill's own lines never use.
  const worded = before.length === 0 && after.length === 0 && stats.some((stat) => added(stat, quality) !== 0);

  return { set, bonus: alone.map((line, i) => mergeRolledLine(line, range[i]!)), own: before, total: worded ? alone : after };
}

/** A skill's quality bonus (`SkillScaling.qualityBonuses`) at a level and a quality, line by line. */
export function qualityLines(bonuses: readonly QualityBonus[], level: number, quality: number): QualityLines[] {
  return bonuses.map((bonus) => linesOf(bonus, level, quality));
}
