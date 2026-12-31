/**
 * The GGPK tables the mod extractor reads. A caller that decodes the tables itself decodes these and nothing else.
 * A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'AbyssBenchTicketTypes',
  'ActiveSkills',
  'Affinities',
  'AffinityTiers',
  'BaseItemTypes',
  'EssenceMods',
  'EssenceTargetItemCategories',
  'ItemClasses',
  'GemEffects',
  'GrantedEffects',
  'ItemExperiencePerLevel',
  'LiquidEmotionOutcomes',
  'ModEffectStats',
  'ModFamily',
  'ModGrantedSkills',
  'Mods',
  'ModType',
  'PassiveKeystoneList',
  'SkillGems',
  'SkillGemsForUniqueStat',
  'Stats',
  'Tags',
  'UniqueMagesLegacy',
] as const;

/**
 * The columns the extractor reads, per table of {@link GGPK_TABLES}. Give it to `@poe2-toolkit/ggpk`'s `exportTables` to
 * decode these and nothing else: a column the extractor does not read cannot then fail the export. A test keeps it in
 * step with the list above and the code.
 */
export const GGPK_COLUMNS: readonly { name: string; columns: readonly string[] }[] = [
  { name: 'AbyssBenchTicketTypes', columns: ['BaseItemType', 'UsableOnItemClasses', 'MaximumItemLevel', 'MinimumModLevel', 'Tag'] },
  // ActiveSkills, BaseItemTypes, GemEffects, GrantedEffects, ItemExperiencePerLevel and SkillGems are what ggpk's
  // `gemSkills` reads for a mod's granted skills (its `GEM_SKILL_COLUMNS`).
  { name: 'ActiveSkills', columns: ['DisplayedName', 'Icon_DDSFile'] },
  { name: 'Affinities', columns: ['AffinityTier', 'Key', 'Id'] },
  { name: 'AffinityTiers', columns: ['Id'] },
  { name: 'BaseItemTypes', columns: ['Id', 'Name'] },
  { name: 'EssenceMods', columns: ['TargetItemCategory', 'Mod', 'OutcomeMods'] },
  { name: 'EssenceTargetItemCategories', columns: ['ItemClasses'] },
  { name: 'GemEffects', columns: ['GrantedEffect'] },
  { name: 'GrantedEffects', columns: ['ActiveSkill'] },
  { name: 'ItemClasses', columns: ['Id'] },
  { name: 'ItemExperiencePerLevel', columns: ['ItemExperienceType', 'ItemCurrentLevel'] },
  {
    name: 'LiquidEmotionOutcomes',
    columns: ['RadiusJewel', 'RubyPrefix', 'RubySuffix', 'EmeraldPrefix', 'EmeraldSuffix', 'SapphirePrefix', 'SapphireSuffix', 'DiamondPrefix', 'DiamondSuffix'],
  },
  { name: 'ModEffectStats', columns: ['Stat', 'Tags', 'ApplyToImplicit', 'ApplyToExplicit', 'Multiplier'] },
  { name: 'ModFamily', columns: ['Id'] },
  { name: 'ModGrantedSkills', columns: ['Mod', 'Skill'] },
  {
    name: 'Mods',
    columns: [
      'Id',
      'HASH32',
      'Name',
      'Level',
      'SpawnLevel_Override',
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
      'RadiusJewelType',
    ],
  },
  { name: 'ModType', columns: ['Name'] },
  { name: 'PassiveKeystoneList', columns: ['DisplayText'] },
  { name: 'SkillGems', columns: ['BaseItemType', 'GemEffects', 'ItemExperienceType'] },
  { name: 'SkillGemsForUniqueStat', columns: ['Index', 'SkillGems'] },
  { name: 'Stats', columns: ['Id', 'IsScalable'] },
  { name: 'Tags', columns: ['Id', 'DisplayString'] },
  { name: 'UniqueMagesLegacy', columns: ['DisplayText'] },
];
