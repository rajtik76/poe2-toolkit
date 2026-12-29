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

/** The levels a character's modifiers can add to the gem as picked, to those it has data of. None over its range, for a support or a skill of one fixed level. */
export function globalLevelsOf(source: GemSource, { key, level, corruption = 0 }: Pick<GemPick, 'key' | 'level' | 'corruption'>): number[] {
  if (level === null || source.gems[key]!.type === 'support') {
    return [];
  }

  const own = level + corruption;

  return (source.scaling[key]?.levels ?? []).flatMap((entry) => (entry.level > own ? [entry.level - own] : []));
}

/** The pick with what the gem cannot have left out, from a link or after another choice: a corruption, a quality past its most, levels past those it has data of. */
export function fittedGem(source: GemSource, pick: GemPick): GemPick {
  if (!Object.hasOwn(source.gems, pick.key)) {
    return pick;
  }

  const { corruption: asked, twiceCorrupted, quality, globalLevels = 0, ...rest } = pick;
  const offered = corruptionsOf(source, pick);
  const corruption = asked === undefined || offered.length === 0 ? undefined : offered.includes(asked) ? asked : 0;
  const corrupted = corruption !== undefined && { corruption, ...(twiceCorrupted && { twiceCorrupted }) };
  const most = mostQuality(source, { ...rest, ...corrupted });
  const added = globalLevelsOf(source, { ...rest, ...corrupted }).filter((levels) => levels <= globalLevels).at(-1);

  return {
    ...rest,
    ...(quality !== undefined && most > 0 && { quality: Math.min(quality, most) }),
    ...corrupted,
    ...(added !== undefined && { globalLevels: added }),
  };
}
