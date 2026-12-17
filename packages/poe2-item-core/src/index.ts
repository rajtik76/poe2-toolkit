/** `@poe2-toolkit/item-core`: an item as a player has it, its sockets and the augments in them, by the game's data. No dependencies, no DOM. */

export type {
  CoreAugment,
  CoreAugmentLimit,
  CoreBase,
  ItemCoreData,
  ItemInstance,
  ItemMod,
  ItemRarity,
  SocketProblem,
} from './types.js';
export { augmentSlots, newItem, socket, socketedAugments, socketProblem, unsocket, withAugments, withQuality, withSockets } from './sockets.js';
export type { SocketData, SocketedAugments } from './sockets.js';
