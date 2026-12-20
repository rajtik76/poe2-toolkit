/**
 * The GGPK tables the mod extractor reads. A caller that decodes the tables itself decodes these and nothing else.
 * A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'EssenceMods',
  'EssenceTargetItemCategories',
  'ItemClasses',
  'ModFamily',
  'Mods',
  'ModType',
  'Stats',
  'Tags',
] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'EssenceMods', columns: ['TargetItemCategory', 'Mod', 'OutcomeMods'] },
  { name: 'EssenceTargetItemCategories', columns: ['ItemClasses'] },
  { name: 'ItemClasses', columns: ['Id'] },
  { name: 'ModFamily', columns: ['Id'] },
  {
    name: 'Mods',
    columns: [
      'Id',
      'Name',
      'Level',
      'Domain',
      'GenerationType',
      'ModType',
      'Families',
      'SpawnWeight_Tags',
      'SpawnWeight_Values',
      'Stat1',
      'Stat2',
      'Stat3',
      'Stat4',
      'Stat5',
      'Stat6',
      'Stat1Value',
      'Stat2Value',
      'Stat3Value',
      'Stat4Value',
      'Stat5Value',
      'Stat6Value',
      'ImplicitTags',
    ],
  },
  { name: 'ModType', columns: ['Name'] },
  { name: 'Stats', columns: ['Id'] },
  { name: 'Tags', columns: ['Id', 'DisplayString'] },
];
