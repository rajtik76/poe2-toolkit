/** @poe2-toolkit/item-extractor: builds base-item data and icons from a {@link GgpkSource}. Source-agnostic: it downloads nothing itself. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';

import { buildItemIcons } from './buildIcons.js';
import type { ItemIconsResult } from './buildIcons.js';
import { buildItems } from './buildItems.js';
import type { ItemData } from './buildItems.js';
import { buildQualityTypes } from './buildQualityTypes.js';
import type { QualityTypes } from './buildQualityTypes.js';

export { buildItems } from './buildItems.js';
export type { ItemData, Item, ItemReq, ItemArmour, ItemBaseVariant, ItemShowIfEmpty, ItemOrigin, ItemVariant, ItemWeapon } from './buildItems.js';
export { buildFlasks } from './buildFlasks.js';
export type { ItemFlask, ItemFlaskBuff } from './buildFlasks.js';
export { buildGrantedSkills } from './buildGrantedSkills.js';
export { buildQualityTypes } from './buildQualityTypes.js';
export type { QualityType, QualityTypes } from './buildQualityTypes.js';
export { ITEM_RARITIES, loadItemTemplate, parseItemTemplate, templatePath } from './itemTemplates.js';
export type { ItemRarity, ItemTemplate, ItemTemplateFile } from './itemTemplates.js';
export type { ItemGrantedSkill } from './buildGrantedSkills.js';
export { uniqueList } from './uniqueList.js';
export type { ItemUnique } from './uniqueList.js';

export { buildItemIcons } from './buildIcons.js';
export type { ItemIconsResult } from './buildIcons.js';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export interface ItemBundle {
  data: ItemData;
  icons: ItemIconsResult;
  /** The kinds of quality Catalysts give, and the mods each raises. */
  qualityTypes: QualityTypes;
}

export type ItemSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractItems(source: ItemSource): Promise<ItemBundle> {
  const data = await buildItems(source);
  const icons = await buildItemIcons(source, data);
  const qualityTypes = await buildQualityTypes(source);

  return { data, icons, qualityTypes };
}
