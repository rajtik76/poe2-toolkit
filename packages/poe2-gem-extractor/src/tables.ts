/**
 * The GGPK tables the gem extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs the gems) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'ActiveSkills',
  'BaseItemTypes',
  'CostTypes',
  'GemEffects',
  'GemTags',
  'GrantedEffectLabels',
  'GrantedEffectQualityStats',
  'GrantedEffects',
  'GrantedEffectsPerLevel',
  'GrantedEffectStatSets',
  'GrantedEffectStatSetsPerLevel',
  'ItemExperiencePerLevel',
  'ItemVisualIdentity',
  'SkillGems',
  'Stats',
  'SupportGems',
] as const;
