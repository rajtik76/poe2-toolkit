/**
 * The GGPK tables the rune extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs the runes) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'BaseItemTypes',
  'ClientStrings2',
  'CurrencyItems',
  'CustomSocketArt',
  'Expedition2WarpingRuneStatToTag',
  'FlavourText',
  'ItemClasses',
  'ItemVisualIdentity',
  'SoulCoreLimits',
  'SoulCores',
  'SoulCoreStatCategories',
  'SoulCoreStats',
  'SoulCoreTypes',
  'Stats',
  'Tags',
] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'BaseItemTypes', columns: ['Id', 'Name', 'ItemVisualIdentity', 'FlavourText', 'Tags', 'HASH32'] },
  { name: 'ClientStrings2', columns: ['Id', 'Text'] },
  { name: 'CurrencyItems', columns: ['BaseItemType', 'StackSize', 'Description'] },
  { name: 'CustomSocketArt', columns: ['BaseItemType', 'Art'] },
  { name: 'Expedition2WarpingRuneStatToTag', columns: ['Stat', 'Tag'] },
  { name: 'FlavourText', columns: ['Id', 'Text'] },
  { name: 'ItemClasses', columns: ['Id', 'Name'] },
  { name: 'ItemVisualIdentity', columns: ['Id', 'DDSFile'] },
  { name: 'SoulCoreLimits', columns: ['Id', 'Limit', 'Text'] },
  {
    name: 'SoulCores',
    columns: [
      'BaseItemType',
      'RequiredLevel',
      'Limit',
      'Description',
      'ExtraDescription',
      'Type',
      'IsSocketBound',
      'CanSocketInUniqueItems',
      'CanSocketInJewellery',
      'CanSocketInCorruptedSanctified',
      'CanSocketInMartialArtistSlots',
    ],
  },
  { name: 'SoulCoreStatCategories', columns: ['Id', 'Display', 'TargetItemClasses', 'ItemClassFlag'] },
  {
    name: 'SoulCoreStats',
    columns: [
      'SoulCore',
      'StatCategory',
      'Stats',
      'StatsValues',
      'BondedStats',
      'BondedStatsValues',
    ],
  },
  { name: 'SoulCoreTypes', columns: ['Id', 'Name', 'EffectStat'] },
  { name: 'Stats', columns: ['Id', 'IsScalable'] },
  { name: 'Tags', columns: ['Id'] },
];
