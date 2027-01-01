/**
 * @poe2-toolkit/mod-extractor: builds item-mod data from a {@link GgpkSource}. Source-agnostic: it downloads nothing itself.
 * The only art of a mod is the icon of a skill it grants. `spawnWeights` share the `Tags.Id` vocabulary of
 * item-extractor's `tags`.
 */

import type { DdsSource, GgpkSource, StatDescriptions } from '@poe2-toolkit/ggpk';

import { modLadders } from '@poe2-toolkit/mod-core';
import type { Bone, ModLadders } from '@poe2-toolkit/mod-core';
import { buildBones } from './buildBones.js';
import { buildModIcons } from './buildIcons.js';
import type { ModIconsResult } from './buildIcons.js';
import { buildModDescriptions, buildMods } from './buildMods.js';
import type { ModData } from './buildMods.js';

export { buildBones } from './buildBones.js';

export { buildModIcons } from './buildIcons.js';
export type { ModIconsResult } from './buildIcons.js';

export { buildModDescriptions, buildMods } from './buildMods.js';
export type { ModData, Mod, ModRaise, ModRoll, ModSpawnWeight, RadiusPassives } from './buildMods.js';

export {
  addableMods, AFFIX_LIMITS, boneFits, canBloodforge, canDesecrate, canRoll, checkModSources, countedMod, essenceSources, fitsItemLevel, gameTier, genesisTreeSources, goesOn, isBloodforged, isDesecrated, isVaalUnique, liquidEmotionSources, MOD_COUNTS, modLadders, rollMods, rollValues, rollWeight, sourceFits,
  spawnLevel, spawnWeight, stonefistSources,
} from '@poe2-toolkit/mod-core';
export type {
  AddableOptions, AffixLimits, AffixMod, AffixRarity, Bone, EssenceMod, LiquidEmotionMod, ModLadders, ModSource, ModSourceIssue, ModSourceProblem, RollableMod, RolledMod, RollItem, RollMod, RollOptions, TransformedMod,
} from '@poe2-toolkit/mod-core';

export { rawModValues } from '@poe2-toolkit/mod-core';
export type { ValueMod } from '@poe2-toolkit/mod-core';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface ModBundle {
  data: ModData;
  /** The description blocks of every stat the mods roll, to render a mod at its values: see {@link buildModDescriptions}. */
  descriptions: StatDescriptions;
  /** The rungs of every tier ladder, for `gameTier` in a page that does not load every mod: see {@link modLadders}. */
  ladders: ModLadders;
  /** The Abyssal bones, which desecrate a rare item: see {@link buildBones}. */
  bones: Bone[];
  /** The icons of the skills the mods grant (`Mod.grantedSkills`), where the source decodes images: see {@link buildModIcons}. */
  icons?: ModIconsResult;
}

/**
 * The source is queried for everything; writing the result is the caller's concern. A source that decodes images
 * (`createCdnSource`'s does) gives the icons of the skills the mods grant too.
 */
export async function extractMods(source: GgpkSource & Partial<DdsSource>): Promise<ModBundle> {
  const data = await buildMods(source);
  // A source that decodes images, kept whole: its `dds` may read the source's own state.
  const images = source.dds === undefined ? undefined : (source as DdsSource);

  return {
    data,
    descriptions: await buildModDescriptions(source, data),
    ladders: modLadders(data),
    bones: await buildBones(source),
    ...(images !== undefined && { icons: await buildModIcons(images, data) }),
  };
}
