/** How far a gem's level and quality go. */

import type { GemLimits, LimitedGem } from './types.js';

/** The levels a corruption adds or takes. No table says it: it is the game's, "+1 Level from Corruption". */
const CORRUPTED_LEVELS = 1;
/** The quality a corruption adds past the gem's maximum. No table says it either: the game's market has 23% and no more. */
const CORRUPTED_QUALITY = 3;

/**
 * The level of a gem that has one alone above 1, its `minLevel` and `maxLevel` alike (Pinnacle of Power, 20); `undefined` for
 * any other. The game shows such a skill without a level, and no levels added to it change what it does.
 */
export function fixedLevel({ minLevel, maxLevel }: Partial<Pick<LimitedGem, 'minLevel' | 'maxLevel'>>): number | undefined {
  return minLevel === maxLevel ? minLevel : undefined;
}

/**
 * The highest level and quality a gem reaches: its own 20 and 20%, and corrupted a level more or fewer beside its own, and
 * 23%. A support has one level, no quality, and cannot be corrupted. A gem of one fixed level has data for that one alone:
 * no corruption changes it.
 */
export function gemLimits(gem: LimitedGem, corrupted = false): GemLimits {
  const changed = corrupted && gem.type !== 'support';

  return {
    level: gem.maxLevel,
    levelFromCorruption: changed && fixedLevel(gem) === undefined ? CORRUPTED_LEVELS : 0,
    quality: gem.maxQuality + (changed ? CORRUPTED_QUALITY : 0),
  };
}
