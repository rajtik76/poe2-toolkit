/**
 * @poe2-toolkit/ggpk - the shared access layer for Path of Exile 2's official GGPK /
 * patch server. Provides the {@link GgpkSource} boundary plus the format
 * decoders (images, stat descriptions) every PoE2 extractor reuses.
 */

export type { GgpkSource, TableRow } from './source.js';
export type { RgbaImage } from './image/types.js';

export { createCdnSource } from './cdnSource.js';
export type { CdnSource, CdnSourceOptions, GgpkImageSource, SpriteRef } from './cdnSource.js';

export { exportTables } from './exportTables.js';
export type { ExportTablesOptions, ExportTablesResult } from './exportTables.js';
export { mergeTableRequests, readTablesRecord } from './tablesRecord.js';
export type { RecordedTable, TableRequest, TablesRecord } from './tablesRecord.js';
export { pruneCache } from './pruneCache.js';
export type { PruneCacheOptions } from './pruneCache.js';

export { decodeDds } from './image/dds.js';
export { encodePng, decodePng } from './image/png.js';

export {
  blockStats,
  isNamedStat,
  isPassiveStat,
  buildStatIndex,
  csdInclude,
  gameDecimals,
  inUnit,
  mergeRangeLine,
  mergeRolledLine,
  pickStatDescriptions,
  renderBlock,
  renderRange,
  renderRolled,
  shownRange,
  shownUnits,
  shownValues,
  statIndexOf,
  statOrder,
  statValueNames,
  unknownHandlers,
} from '@poe2-toolkit/stat-descriptions';
export type {
  RangeOptions,
  RenderedBlock,
  RenderOptions,
  ShownRange,
  StatDescriptionBlock,
  StatDescriptions,
  StatIndex,
  StatValueNames,
  ValueUnit,
} from '@poe2-toolkit/stat-descriptions';

export { decodeDdsIcons, iconsResult, mergeIcons } from './decodeDdsIcons.js';
export type { DdsSource, DdsIconsResult, IconsReport } from './decodeDdsIcons.js';

export { decodeSpriteIcons } from './decodeSpriteIcons.js';
export type { SpriteSource } from './decodeSpriteIcons.js';

export { iconFile } from './iconFile/index.js';

export { GEM_SKILL_COLUMNS, gemNameWithoutSlots, gemProgressions, gemSkills } from './gemSkills.js';
export type { GemLevels, GemSkill } from './gemSkills.js';

export { itemTemplateChain, parseItemTemplate, templateField, templateMaxQuality, templateMaxSockets, templatePath } from './itemTemplates.js';
export type { ItemTemplateFile } from './itemTemplates.js';

export { ITEM_CLASS_FLAGS, itemClassFlag } from './itemClassFlags.js';
export type { ItemClassFlag } from './itemClassFlags.js';

export { MOD_DOMAINS, modDomainName } from './modDomains.js';
export type { ModDomainName } from './modDomains.js';

export { schemaEnum } from './datSchema.js';
export type { SchemaEnumeration, TableSchema } from './datSchema.js';

export { mapConcurrent } from './mapConcurrent.js';
