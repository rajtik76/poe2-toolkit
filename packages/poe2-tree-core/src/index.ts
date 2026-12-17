/** `@poe2-toolkit/tree-core`: headless geometry engine for the PoE2 passive tree. No DOM, no canvas, source-agnostic (adapters live in subpaths such as `/ggg`). */

export type {
  TreeData,
  TreeConstants,
  Group,
  TreeNode,
  NodeOption,
  AttributeChoice,
  JewelInfo,
  NodeConnection,
  Size,
  ClassDef,
  CentreArt,
  AscendancyDef,
  SpriteFrame,
  SpriteManifest,
  Point,
  WorldRect,
  PointBudget,
  Scene,
  PlacedNode,
  NodeKind,
  PlacedConnection,
  PlacedEffect,
  CentreLayout,
  ClassAnchor,
  HubRim,
  BuildAllocation,
  WeaponSet,
  AllocMode,
  SceneOptions,
  Viewport,
  ScreenScene,
  ScreenNode,
  ScreenConnection,
  ScreenEffect,
} from './types.js';

export { nodePosition } from './geometry/orbit.js';

export { computeCentreLayout } from './geometry/centre.js';

export { project, projectPoint, screenToWorld, nodeAt } from './geometry/project.js';

export { allocatedBounds, allocatedBoundsWithCentre, classBounds, hubBounds, nodeBounds } from './geometry/framing.js';
export type { NodeBoundsOptions } from './geometry/framing.js';
export { ascendancyDiscOwner, ascendancyOffset } from './geometry/ascendancyDisc.js';

export { spriteManifest } from './sprites.js';
export { HUB_RING_ART, ascendancyPortraitArt, classPortraitArt, hubArt } from './hubArt.js';
export type { HubArt } from './hubArt.js';
export { classCatalog, isPlayableClass } from './classCatalog.js';
export type { CatalogAscendancy, CatalogClass } from './classCatalog.js';
export type { AtlasFrameMap } from './sprites.js';

export { buildScene } from './scene/buildScene.js';
export { chosenAttributeOption, classOverrideNode, overrideTargetIds, shownNode } from './scene/shownNode.js';
export { searchNodes } from './scene/search.js';
export { equipmentOptions, EQUIPMENT_RULES } from './scene/equipment.js';
export type { EquipmentOptions, EquipmentRule } from './scene/equipment.js';
export { ascendancyNodeOwner, findAscendancy } from './scene/ascendancy.js';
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
} from './scene/allocate.js';
export { WEAPON_SETS, weaponSetCount, weaponSetPointBonus } from './scene/weaponSets.js';
export { ASCENDANCY_POINT_LIMIT, passivePointBonus, pointUsage } from './scene/points.js';
export type { PointUsage } from './scene/points.js';
export {
  allocatedVariantOption,
  alternateClassStarts,
  chosenVariantOption,
  effectivePick,
  effectiveStatLines,
  effectiveStats,
  migrateVariantChoices,
  withVariantPicks,
} from './scene/variants.js';
export type { VariantChoices } from './scene/variants.js';
export type { AllocationOutcome, TreeGraph, WeaponSetAllocation } from './scene/allocate.js';
export { placeConnection } from './scene/connections.js';
export { classifyNode, nodeTargetSize } from './scene/nodeSize.js';
export type { NodeKindFlags } from './scene/nodeSize.js';
export { markedName, markedStats, plainText } from './markup.js';
export type { NodeSize } from './scene/nodeSize.js';

// Source adapters live in subpaths (e.g. `@poe2-toolkit/tree-core/ggg`) to keep this entry point source-agnostic.
