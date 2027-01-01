/** `@poe2-toolkit/tree-core`: headless model of the PoE2 passive tree: its data, a build's allocation on it and the game's rules for both. No geometry (that is `@poe2-toolkit/tree-scene`), no DOM, source-agnostic (adapters live in subpaths such as `/ggg`). */

export type {
  TreeData,
  TreeConstants,
  Group,
  TreeNode,
  NodeOption,
  ConditionalOption,
  AttributeChoice,
  JewelInfo,
  JewelRadii,
  JewelRadius,
  JewelRadiusArt,
  JewelRadiusSize,
  NodeConnection,
  Size,
  ClassDef,
  CentreArt,
  AscendancyDef,
  AtlasTree,
  Point,
  WorldRect,
  PointBudget,
  JewelPassive,
  QuestReward,
  QuestPassive,
  NodeKind,
  PassiveNode,
  BuildAllocation,
  WeaponSet,
  AllocMode,
} from './types.js';

export { HUB_RING_ART, ascendancyPortraitArt, classPortraitArt, hubArt } from './hubArt.js';
export type { HubArt } from './hubArt.js';
export { classCatalog, isPlayableClass } from './classCatalog.js';
export type { CatalogAscendancy, CatalogClass } from './classCatalog.js';
export { ascendancySkills, buildAscendancySkills } from './ascendancySkills.js';
export type { AscendancySkill, AscendancySkillOption } from './ascendancySkills.js';
export { attributeOptions, chooseAttribute, chosenAttributeOption } from './passives/attributes.js';
export type { AttributePicks } from './passives/attributes.js';
export { classOverrideNode, overrideTargetIds, shownNode } from './passives/shownNode.js';
export { passiveNode, passiveNodes } from './passives/passiveNode.js';
export { searchNodes } from './passives/search.js';
export { instillableNodes } from './passives/instillable.js';
export { equipmentOptions, EQUIPMENT_RULES } from './passives/equipment.js';
export type { EquipmentOptions, EquipmentRule } from './passives/equipment.js';
export { treeStats } from './passives/treeStats.js';
export type { TreeStat, TreeStatsOptions, TreeStatSource } from './passives/treeStats.js';
export { questPassives, searchQuestRewards, toggleQuestReward } from './passives/questRewards.js';
export { jewelRadius } from './passives/jewelRadius.js';
export { jewelSocketProblem } from './passives/jewelSocket.js';
export type { JewelSocketProblem } from './passives/jewelSocket.js';
export { ascendancyNodeOwner, findAscendancy } from './passives/ascendancy.js';
export {
  allocationOutcome,
  allocationPath,
  ascendancyOutcome,
  ascendancyStartNode,
  buildAscendancyGraph,
  buildTreeGraph,
  chooseVariant,
  clearAscendancyAllocation,
  freshAllocation,
  isUnlocked,
  pathToNode,
  pruneAllocation,
  reachable,
  removalSet,
  toggleAllocation,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
  weaponSetRemovalSet,
} from './passives/allocate.js';
export { WEAPON_SETS, weaponSetCount, weaponSetPointBonus } from './passives/weaponSets.js';
export { ASCENDANCY_POINT_LIMIT, passivePointBonus, pointUsage } from './passives/points.js';
export type { PointUsage } from './passives/points.js';
export {
  allocatedVariantOption,
  alternateClassStarts,
  chosenVariantOption,
  effectivePick,
  effectiveStatLines,
  effectiveStats,
  migrateVariantChoices,
  withVariantPicks,
} from './passives/variants.js';
export type { VariantChoices } from './passives/variants.js';
export type { AllocationOutcome, TreeGraph, WeaponSetAllocation } from './passives/allocate.js';
export { atlasOutcome, atlasPoints, chooseAtlasOption, pruneAtlasAllocation, toggleAtlasNode } from './passives/atlas.js';
export type { AtlasAllocation, AtlasPoints } from './passives/atlas.js';
export { classifyNode } from './passives/nodeKind.js';
export type { NodeKindFlags } from './passives/nodeKind.js';
export { markedName, markedStats, plainText } from './markup.js';
// Source adapters live in subpaths (e.g. `@poe2-toolkit/tree-core/ggg`) to keep this entry point source-agnostic.
