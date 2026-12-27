/** @poe2-toolkit/gem-extractor: builds gem data and icons from a {@link GgpkSource}. Source-agnostic: it downloads nothing itself. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';

import { buildGems } from './buildGems.js';
import type { GemData } from './buildGems.js';
import { buildGemIcons } from './buildIcons.js';
import type { GemIconsResult } from './buildIcons.js';

export {
  buildGems, flavourLines, GEM_TOOLTIP_ART, gemStatRequirement, skillDisplayOrder, stripBbcode,
} from './buildGems.js';
export type {
  GemData, Gem, GemReq, GemLevel, GemRequirement, GemKind, GemType, GemColor, GemFamily, GemSocketArt, KalguuranSupportLimit, GrantedSkillSockets,
  GemCost, GemStatLine, GemStatSet, GemLevelScaling, GemScaling, GemStatRange, GemTooltipArt,
  GrantedSkill, SkillScaling, WeaponRequirement, GemRangeNumber, GemRangeCost, GemRangeStatSet,
} from './buildGems.js';

export { qualityLines } from './quality.js';
export type { QualityBonus, QualityLines, QualityStat } from './quality.js';

export { GEM_ORIGINS } from './origins.js';
export type { GemAscendancy, GemOrigin, WeaponPair } from './origins.js';

export { SUPPORT_ATTRIBUTE_POINTS, supportBrackets, supportRequirement } from './supportRequirement.js';
export type { SupportGemLike, SupportRequirement } from './supportRequirement.js';

export { canSupport, panelSkill, supportPanel, typeExpressionMatches, withSupportTypes } from './skillTypes.js';
export type { PanelRow, PanelSkill, PanelSkillSource, SkillTypes, SupportOptions, SupportPanel, SupportRule } from './skillTypes.js';

export { buildGemIcons } from './buildIcons.js';
export type { GemIconInput, GemIconsResult, GemIconSource } from './buildIcons.js';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface GemBundle {
  data: GemData;
  icons: GemIconsResult;
}

export type GemSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractGems(source: GemSource): Promise<GemBundle> {
  const data = await buildGems(source);
  const icons = await buildGemIcons(source, data);

  return { data, icons };
}
