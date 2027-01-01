/** The check of what an app says of a gem: its level and quality, held to the gem's own data. */

import { fixedLevel, gemLimits } from '@poe2-toolkit/gem-core';

import type { GemTooltipInput } from './gemTooltip.js';
import { own } from './own.js';
import { entryOf } from './problems.js';
import type { TooltipProblem } from './problems.js';
import type { TooltipGem } from './types.js';

/** A gem's input that passed: the gem looked up, what failed left out. */
export interface CheckedGem {
  gem: TooltipGem;
  input: GemTooltipInput;
  problems: TooltipProblem[];
  /** A line in place of the level and the quality left out: none, unless the input has `showProblems`. */
  placeholders: string[];
}

const within = (value: number, min: number, max: number): boolean => Number.isInteger(value) && value >= min && value <= max;

/** How far the gem goes, corrupted or not: gem-core's rule. A gem without what it reads (older data) is held to none. */
function limitsOf({ type, maxLevel, minLevel, maxQuality }: TooltipGem, corrupted: boolean): { levelFromCorruption: number; quality: number } {
  return type === undefined || maxLevel === undefined || maxQuality === undefined
    ? { levelFromCorruption: Infinity, quality: Infinity }
    : gemLimits({ type, maxLevel, maxQuality, ...(minLevel !== undefined && { minLevel }) }, corrupted);
}

/**
 * A gem's input held to its data. A level the gem does not have is left out, with what changes it, and the gem shows
 * over its levels; a change past what the skill has data for, and a quality past the gem's, are left out alone.
 *
 * @throws {TooltipInputError} without an id the data has.
 */
export function checkGem(input: GemTooltipInput): CheckedGem {
  const { id, gemData, level, levelFromCorruption = 0, levelFromGlobalModifiers = 0, quality, showProblems = false } = input;
  const gem = entryOf(gemData.gems, id, 'gem');
  const corrupted = input.corrupted === true || input.twiceCorrupted === true || levelFromCorruption !== 0;
  const limits = limitsOf(gem, corrupted);
  const { minLevel = 1, maxLevel = Infinity } = gem;
  const kept: GemTooltipInput = { ...input };
  const problems: TooltipProblem[] = [];
  const past = (path: string, value: number, min: number, max: number): void => {
    problems.push({ severity: 'error', code: 'out-of-range', path, id, value, ...(Number.isFinite(min) && { min }), ...(Number.isFinite(max) && { max }) });
  };

  if (level !== undefined && !within(level, minLevel, maxLevel)) {
    past('level', level, minLevel, maxLevel);
    delete kept.level;
    delete kept.levelFromCorruption;
    delete kept.levelFromGlobalModifiers;
  } else {
    // The levels the skill has data for: past them its rows would be another level's. A level range is not changed, nor what
    // a skill of one fixed level does.
    const known = fixedLevel(gem) === undefined ? (own(gemData.scaling, id)?.levels ?? []).map((entry) => entry.level) : [];
    const at = level ?? (minLevel === maxLevel ? minLevel : undefined);
    const has = (changed: number): boolean => at === undefined || !known.includes(at) || known.includes(changed);
    const most = limits.levelFromCorruption;

    if (!within(levelFromCorruption, -most, most)) {
      // Not -most, which is -0 for none.
      past('levelFromCorruption', levelFromCorruption, 0 - most, most);
      delete kept.levelFromCorruption;
    }

    // Together they reach the level: the modifiers go first, a corruption is the gem's own.
    const corruptedTo = () => (at ?? 0) + (kept.levelFromCorruption ?? 0);

    if (!Number.isInteger(levelFromGlobalModifiers) || (levelFromGlobalModifiers !== 0 && !has(corruptedTo() + levelFromGlobalModifiers))) {
      past('levelFromGlobalModifiers', levelFromGlobalModifiers, Math.min(...known) - corruptedTo(), Math.max(...known) - corruptedTo());
      delete kept.levelFromGlobalModifiers;
    }

    if (!has(corruptedTo() + (kept.levelFromGlobalModifiers ?? 0))) {
      past('levelFromCorruption', levelFromCorruption, Math.min(...known) - at!, Math.max(...known) - at!);
      delete kept.levelFromCorruption;
    }
  }

  if (quality !== undefined && !within(quality, 0, limits.quality)) {
    past('quality', quality, 0, limits.quality);
    delete kept.quality;
  }

  return {
    gem,
    input: kept,
    problems,
    placeholders: showProblems ? [...new Set(problems.map(({ path }) => (path === 'quality' ? 'Invalid quality' : 'Invalid level')))] : [],
  };
}
