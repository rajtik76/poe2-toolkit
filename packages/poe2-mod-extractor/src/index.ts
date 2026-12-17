/**
 * @poe2-toolkit/mod-extractor: builds item-mod data from a {@link GgpkSource}. Source-agnostic: it downloads nothing itself.
 * Mods carry no art, so the bundle has only `data`. `spawnWeights` share the `Tags.Id` vocabulary of item-extractor's `tags`.
 */

import type { GgpkSource, StatDescriptions } from '@poe2-toolkit/ggpk';

import { buildModDescriptions, buildMods } from './buildMods.js';
import type { ModData } from './buildMods.js';
import { modLadders } from './rolls.js';
import type { ModLadders } from './rolls.js';

export { buildModDescriptions, buildMods } from './buildMods.js';
export type { ModData, Mod, ModRoll, ModSpawnWeight } from './buildMods.js';

export { addableMods, AFFIX_LIMITS, canRoll, gameTier, modLadders, rollMods, rollValues, spawnWeight } from './rolls.js';
export type { AddableOptions, AffixMod, AffixRarity, ModLadders, RollableMod, RolledMod, RollItem, RollMod } from './rolls.js';

export { rawModValues } from './values.js';
export type { ValueMod } from './values.js';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface ModBundle {
  data: ModData;
  /** The description blocks of every stat the mods roll, to render a mod at its values: see {@link buildModDescriptions}. */
  descriptions: StatDescriptions;
  /** The rungs of every tier ladder, for `gameTier` in a page that does not load every mod: see {@link modLadders}. */
  ladders: ModLadders;
}

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractMods(source: GgpkSource): Promise<ModBundle> {
  const data = await buildMods(source);

  return { data, descriptions: await buildModDescriptions(source, data), ladders: modLadders(data) };
}
