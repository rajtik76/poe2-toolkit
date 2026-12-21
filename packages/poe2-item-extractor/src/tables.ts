/**
 * The GGPK tables the item extractor reads. A caller that decodes the tables itself decodes these and nothing else.
 * A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'ActiveSkills',
  'ArmourTypes',
  'AttributeRequirements',
  'BaseItemTypes',
  'BuffDefinitions',
  'CharacterSkillDisplayMods',
  'ComponentCharges',
  'FlavourText',
  'Flasks',
  'GemEffects',
  'GrantedEffects',
  'ItemClassCategories',
  'ItemClasses',
  'ItemExperiencePerLevel',
  'ItemInherentSkills',
  'ItemSpirit',
  'ItemVisualIdentity',
  'Mods',
  'ModType',
  'ShieldTypes',
  'SkillGems',
  'Stats',
  'Tags',
  'UniqueStashLayout',
  'UniqueStashTypes',
  'UtilityFlaskBuffs',
  'WeaponTypes',
  'Words',
] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'ActiveSkills', columns: ['DisplayedName', 'Icon_DDSFile'] },
  { name: 'ArmourTypes', columns: ['BaseItemType', 'Armour', 'Evasion', 'EnergyShield', 'Ward'] },
  { name: 'AttributeRequirements', columns: ['BaseItemType', 'ReqStr', 'ReqDex', 'ReqInt'] },
  {
    name: 'BaseItemTypes',
    columns: [
      'Id',
      'Name',
      'ItemClass',
      'InheritsFrom',
      'Width',
      'Height',
      'Tags',
      'ItemVisualIdentity',
      'DropLevel',
      'ModDomain',
      'Implicit_Mods',
    ],
  },
  { name: 'BuffDefinitions', columns: ['GrantedStats', 'GrantedFlags'] },
  { name: 'CharacterSkillDisplayMods', columns: ['Mod', 'SkillGem', 'OffHandOnly'] },
  { name: 'ComponentCharges', columns: ['BaseItemTypesKey', 'PerCharge', 'MaxCharges'] },
  { name: 'FlavourText', columns: ['Id', 'Text'] },
  { name: 'Flasks', columns: ['BaseItemType', 'Type', 'LifePerUse', 'ManaPerUse', 'RecoveryTime', 'UtilityBuff'] },
  { name: 'GemEffects', columns: ['GrantedEffect'] },
  { name: 'GrantedEffects', columns: ['ActiveSkill'] },
  { name: 'ItemClassCategories', columns: ['Text'] },
  { name: 'ItemClasses', columns: ['Id', 'Name', 'ItemClassCategory', 'ItemClassFlags'] },
  { name: 'ItemExperiencePerLevel', columns: ['ItemExperienceType'] },
  { name: 'ItemInherentSkills', columns: ['BaseItemType', 'SkillsGranted'] },
  { name: 'ItemSpirit', columns: ['BaseItemType', 'SpiritGranted'] },
  { name: 'ItemVisualIdentity', columns: ['Id', 'DDSFile', 'AOFile'] },
  { name: 'Mods', columns: ['Id', 'ModType', 'Tags', 'Stat1', 'Stat2', 'Stat3', 'Stat4', 'Stat5', 'Stat6'] },
  { name: 'ModType', columns: ['Name'] },
  { name: 'ShieldTypes', columns: ['BaseItemType', 'Block'] },
  { name: 'SkillGems', columns: ['BaseItemType', 'GemEffects', 'ItemExperienceType'] },
  { name: 'Stats', columns: ['Id'] },
  { name: 'Tags', columns: ['Id'] },
  {
    name: 'UniqueStashLayout',
    columns: ['WordsKey', 'ItemVisualIdentityKey', 'UniqueStashTypesKey', 'ShowIfEmptyStandard', 'ShowIfEmptyChallengeLeague'],
  },
  { name: 'UniqueStashTypes', columns: ['Id'] },
  { name: 'UtilityFlaskBuffs', columns: ['BuffDefinition', 'StatValues'] },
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
  { name: 'Words', columns: ['Text', 'Text2'] },
];
