/** `@poe2-toolkit/paperdoll-scene`: the paper doll as a scene any view draws, the items paperdoll-core says are worn in their slots, their sockets and jewel sockets over their art. No DOM. */

export type {
  DollArt,
  DollAugment,
  DollBox,
  DollLayout,
  DollLayoutJewelSockets,
  DollLayoutOtherSetSlot,
  DollLayoutSlot,
  DollLayoutSockets,
  DollLayoutTab,
  PaperdollScene,
  PaperdollSceneData,
  SceneItem,
  SceneJewelSocket,
  SceneOptions,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
  SceneTab,
} from './types.js';
export { buildScene } from './scene.js';

// What a scene speaks in of paperdoll-core, handed on so a view takes this package alone.
export type { Equipment, OffHandRule, SlotProblem, UnshownItem } from '@poe2-toolkit/paperdoll-core';
