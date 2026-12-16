/**
 * The GGPK tables the item extractor reads. A caller that decodes the tables itself decodes these and nothing else.
 * A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'ArmourTypes',
  'AttributeRequirements',
  'BaseItemTypes',
  'FlavourText',
  'ItemClassCategories',
  'ItemClasses',
  'ItemSpirit',
  'ItemVisualIdentity',
  'Mods',
  'ShieldTypes',
  'Tags',
  'UniqueStashLayout',
  'UniqueStashTypes',
  'WeaponTypes',
  'Words',
] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'ArmourTypes', columns: ['BaseItemType', 'Armour', 'Evasion', 'EnergyShield', 'Ward'] },
  { name: 'AttributeRequirements', columns: ['BaseItemType', 'ReqStr', 'ReqDex', 'ReqInt'] },
  {
    name: 'BaseItemTypes',
    columns: [
      'Id',
      'Name',
      'ItemClass',
      'Tags',
      'ItemVisualIdentity',
      'DropLevel',
      'ModDomain',
      'Implicit_Mods',
    ],
  },
  { name: 'FlavourText', columns: ['Id', 'Text'] },
  { name: 'ItemClassCategories', columns: ['Text'] },
  { name: 'ItemClasses', columns: ['Id', 'Name', 'ItemClassCategory'] },
  { name: 'ItemSpirit', columns: ['BaseItemType', 'SpiritGranted'] },
  { name: 'ItemVisualIdentity', columns: ['Id', 'DDSFile', 'AOFile'] },
  { name: 'Mods', columns: ['Id'] },
  { name: 'ShieldTypes', columns: ['BaseItemType', 'Block'] },
  { name: 'Tags', columns: ['Id'] },
  { name: 'UniqueStashLayout', columns: ['WordsKey', 'ItemVisualIdentityKey', 'UniqueStashTypesKey'] },
  { name: 'UniqueStashTypes', columns: ['Id'] },
  {
    name: 'WeaponTypes',
    columns: [
      'BaseItemType',
      'CritChance',
      'Speed',
      'DamageMin',
      'DamageMax',
      'RangeMax',
      'ReloadTime',
    ],
  },
  { name: 'Words', columns: ['Text'] },
];
