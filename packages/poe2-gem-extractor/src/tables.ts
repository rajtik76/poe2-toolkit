/**
 * The GGPK tables the gem extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs the gems) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'ActiveSkills',
  'ActiveSkillType',
  'ActiveSkillWeaponRequirement',
  'BaseItemTypes',
  'ClientStrings',
  'CostTypes',
  'FlavourText',
  'GemEffects',
  'GemTags',
  'GrantedEffectLabels',
  'GrantedEffectQualityStats',
  'GrantedEffects',
  'GrantedEffectsPerLevel',
  'GrantedEffectStatSets',
  'GrantedEffectStatSetsPerLevel',
  'ItemClassCategories',
  'ItemClasses',
  'ItemExperiencePerLevel',
  'ItemVisualIdentity',
  'SkillGems',
  'Stats',
  'SupportGemFamily',
  'SupportGems',
  'WieldableClasses',
] as const;
