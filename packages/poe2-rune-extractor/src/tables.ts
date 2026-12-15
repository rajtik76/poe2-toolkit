/**
 * The GGPK tables the rune extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs the runes) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'BaseItemTypes',
  'ClientStrings2',
  'CurrencyItems',
  'FlavourText',
  'ItemClasses',
  'ItemVisualIdentity',
  'SoulCoreLimits',
  'SoulCores',
  'SoulCoreStatCategories',
  'SoulCoreStats',
  'SoulCoreTypes',
  'Stats',
] as const;
