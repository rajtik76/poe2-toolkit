/** How far a gem's level and quality go. */

import type { GemLimits, LimitedGem } from './types.js';

/** The levels a corruption adds or takes. No table says it: it is the game's, "+1 Level from Corruption". */
const CORRUPTED_LEVELS = 1;
/** The quality a corruption adds past the gem's maximum. No table says it either: the game's market has 23% and no more. */
const CORRUPTED_QUALITY = 3;

/**
 * The highest level and quality a gem reaches: its own 20 and 20%, and corrupted a level more or fewer beside its own, and
 * 23%. A support has one level, no quality, and cannot be corrupted. A gem of one fixed level has data for that one alone:
 * no corruption changes it.
 */
export function gemLimits(gem: LimitedGem, corrupted = false): GemLimits {
  const changed = corrupted && gem.type !== 'support';

  return {
    level: gem.maxLevel,
    levelFromCorruption: changed && gem.minLevel !== gem.maxLevel ? CORRUPTED_LEVELS : 0,
    quality: gem.maxQuality + (changed ? CORRUPTED_QUALITY : 0),
  };
}
