/** `@poe2-toolkit/tree-scene`: the geometry of the PoE2 passive tree. tree-core's data and allocation in, a positioned scene out, and its projection to the screen. No DOM, no canvas. */

export type {
  SpriteFrame,
  SpriteManifest,
  Scene,
  PlacedNode,
  PlacedConnection,
  PlacedEffect,
  PlacedJewelRadius,
  PlacedQuestReward,
  PlacedAtlas,
  CentreLayout,
  ClassAnchor,
  HubRim,
  SceneOptions,
  Viewport,
  ScreenScene,
  ScreenNode,
  ScreenConnection,
  ScreenEffect,
  ScreenJewelRadius,
  ScreenQuestReward,
} from './types.js';

export { buildScene } from './scene/buildScene.js';
export { buildAtlasScene } from './scene/buildAtlasScene.js';
export type { AtlasSceneOptions } from './scene/buildAtlasScene.js';
export { placeConnection } from './scene/connections.js';
export { nodeTargetSize } from './scene/nodeSize.js';
export type { NodeSize } from './scene/nodeSize.js';

export { nodePosition } from './geometry/orbit.js';
export { computeCentreLayout } from './geometry/centre.js';
export { project, projectPoint, screenToWorld, nodeAt, questRewardAt } from './geometry/project.js';
export { allocatedBounds, allocatedBoundsWithCentre, classBounds, hubBounds, nodeBounds } from './geometry/framing.js';
export type { NodeBoundsOptions } from './geometry/framing.js';
export { ascendancyDiscOwner, ascendancyOffset } from './geometry/ascendancyDisc.js';

export { spriteManifest } from './sprites.js';
export type { AtlasFrameMap } from './sprites.js';

// What a scene speaks in of tree-core, handed on so a view takes this package alone.
export { WEAPON_SETS } from '@poe2-toolkit/tree-core';
export type { AllocationOutcome, HubArt, JewelInfo, JewelRadiusArt, NodeKind, Point, Size, WeaponSet, WorldRect } from '@poe2-toolkit/tree-core';
