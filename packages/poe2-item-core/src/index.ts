/** `@poe2-toolkit/item-core`: an item as a player has it, its sockets with the augments in them and its jewel sockets with their jewels, by the game's data. No dependencies, no DOM. */

export type {
  CoreAugment,
  CoreAugmentLimit,
  CoreBase,
  CoreJewelSockets,
  CoreMod,
  ItemCoreData,
  ItemInstance,
  ItemMod,
  ItemRarity,
  JewelProblem,
  SocketProblem,
} from './types.js';
export { newItem, newUnique, socket, socketedAugments, socketProblem, unsocket, withAugments, withQuality, withSockets } from './sockets.js';
export type { SocketData, SocketedAugments } from './sockets.js';
export { augmentSlots } from './slots.js';
export { jewelProblem, jewelSocketLimit, jewelSocketsMade, socketJewel, unsocketJewel, withJewels, withJewelSockets } from './jewels.js';
export { qualityLimit, socketLimit } from './limits.js';
export type { LimitData } from './limits.js';
