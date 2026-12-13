/**
 * The GGPK tables the tree extractor reads. A caller that decodes the tables itself (the repo's setup script, a build
 * that only needs the tree) decodes these and nothing else. A test keeps the list in step with the code.
 */
export const GGPK_TABLES = [
  'Ascendancy',
  'AscendancyPassiveSkillOverrides',
  'BaseItemTypes',
  'BlightCraftingItems',
  'BlightCraftingRecipes',
  'BlightCraftingResults',
  'Characters',
  'ClassPassiveSkillOverrides',
  'ExperienceLevels',
  'PassiveJewelSlots',
  'PassiveSkillMasteryGroups',
  'PassiveSkills',
  'PassiveSkillTreeMasteryArt',
  'PassiveSkillTreeNodeFrameArt',
  'PassiveSkillTreeUIArt',
  'PassiveSkillVariants',
  'QuestFlags',
  'QuestStaticRewards',
  'SkillGems',
  'Stats',
] as const;
