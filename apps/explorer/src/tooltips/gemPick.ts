import { gemLimits } from '@poe2-toolkit/gem-core';
import type { GemSource } from '../data/gemBundle';
import type { Corruption, TooltipPick } from './urlState';

export type GemPick = Extract<TooltipPick, { kind: 'gem' }>;

/** The most quality the gem has as picked, corrupted or not (gem-core's `gemLimits`); 0 for a support. */
export function mostQuality(source: GemSource, pick: GemPick): number {
  return gemLimits(source.gems[pick.key]!, pick.corruption !== undefined).quality;
}

/** The corruptions the gem can have at the level picked: a change of level only of its own levels, to one it has data of. None for a support. */
export function corruptionsOf(source: GemSource, { key, level }: Pick<GemPick, 'key' | 'level'>): Corruption[] {
  const gem = source.gems[key]!;
  const limits = gemLimits(gem, true);
  const levels = new Set(source.scaling[key]?.levels.map((entry) => entry.level));

  // Corruption takes it no further: it cannot be corrupted. A skill of one fixed level can, for its quality.
  if (limits.levelFromCorruption === 0 && limits.quality === gemLimits(gem).quality) {
    return [];
  }

  return ([0, 1, -1] as const).filter((change) => change === 0 || (level !== null && level <= limits.level && levels.has(level + change)));
}

/** The pick with what the gem cannot have left out, from a link or after another choice: a corruption, a quality past its most. */
export function fittedGem(source: GemSource, pick: GemPick): GemPick {
  if (!Object.hasOwn(source.gems, pick.key)) {
    return pick;
  }

  const { corruption, twiceCorrupted, quality, ...rest } = pick;
  const offered = corruptionsOf(source, pick);
  const corrupted = corruption !== undefined && offered.length > 0;
  const most = mostQuality(source, { ...rest, ...(corrupted && { corruption }) });

  return {
    ...rest,
    ...(quality !== undefined && most > 0 && { quality: Math.min(quality, most) }),
    ...(corrupted && { corruption: offered.includes(corruption) ? corruption : 0, ...(twiceCorrupted && { twiceCorrupted }) }),
  };
}
