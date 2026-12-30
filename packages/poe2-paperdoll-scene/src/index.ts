/** `@poe2-toolkit/paperdoll-scene`: the paper doll as a scene any view draws, the items paperdoll-core says are worn in their slots, their sockets and jewel sockets over their art. No DOM. */

export type {
  DollArt,
  DollAugment,
  DollBox,
  DollLayout,
  DollLayoutCharms,
  DollLayoutJewelSockets,
  DollLayoutOtherSetSlot,
  DollLayoutSlot,
  DollLayoutSockets,
  DollLayoutTab,
  DollLayoutTattoos,
  DollTattooButton,
  PaperdollScene,
  PaperdollSceneData,
  SceneItem,
  SceneJewelSocket,
  SceneOptions,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
  SceneTab,
  SceneTattoo,
  SceneTattoos,
} from './types.js';
export { buildScene } from './scene.js';

// What a scene speaks in of paperdoll-core, and the slots the game would show, to add an app's own to (`options.slots`),
// handed on so a view takes this package alone.
export { shownSlots } from '@poe2-toolkit/paperdoll-core';
export type { Equipment, OffHandRule, SlotProblem, TattooProblem, UnshownItem } from '@poe2-toolkit/paperdoll-core';
