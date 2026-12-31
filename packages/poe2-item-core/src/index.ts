/** `@poe2-toolkit/item-core`: an item as a player has it, its sockets with the augments in them and its jewel sockets with their jewels, by the game's data, and put together from its parts and checked. No DOM. */

export type {
  AugmentStat,
  CoreAugment,
  CoreAugmentLimit,
  CoreBase,
  CoreBaseVariant,
  CoreMod,
  CoreQualityType,
  ItemCoreData,
  ItemInstance,
  ExplicitMod,
  ItemMod,
  ModMarks,
  ItemRarity,
  ModRaise,
  RaisableMod,
  JewelProblem,
  SocketProblem,
  UniqueChoice,
  UniqueDefinition,
  UniqueModLine,
  UniqueOption,
  UniquePicks,
} from './types.js';
export { augmentsTaken, heldProblem, newItem, socket, socketedAugments, socketProblem, unsocket, withAugments, withQuality, withSockets } from './sockets.js';
export type { SocketData, SocketedAugments } from './sockets.js';
export { augmentEffect, augmentSlots, augmentStats, augmentTags, itemAugmentSlots, itemTags, raisedStats } from './slots.js';
export type { AugmentEffects, SlotBase, SlotData } from './slots.js';
export { jewelProblem, jewelSocketLimit, jewelSocketsMade, jewelsTaken, socketJewel, unsocketJewel, withJewels, withJewelSockets } from './jewels.js';
export { affixLimits, craftedLimit, qualityLimit, qualityLimitOf, socketLimit } from './limits.js';
export { sanctifiedRange } from './ranges.js';
export { checkUniqueDefinitions, newUnique, uniqueModProblems } from './uniques.js';
export type { UniqueDefinitionIssue, UniqueDefinitionProblem, UniqueModIssue, UniqueModProblem } from './uniques.js';
export { resolvePicks, uniqueBaseVariant, uniqueDefinition, uniqueLines, uniqueVariant } from './definitions.js';
export { itemBase } from './bases.js';
export { isTransformed, itemDefinition } from './stonefist.js';
export { canBeInstilled, enchantLimits } from './enchants.js';
export type { EnchantLimits } from './enchants.js';
export type { UniqueLines } from './definitions.js';
export type { LimitData, QualityBase } from './limits.js';
export { assembleItem, ItemPartsError } from './assemble.js';
export type { AssembleData, AssembleMod, AssembleOptions, ItemPart, ItemPartProblem, ItemParts, ItemProblem } from './assemble.js';
export { itemStats, statTotals } from './itemStats.js';
export type { ItemStat, ItemStatsData, ItemStatSource } from './itemStats.js';
export { modIncrease, modRaises, raisedValue } from './raise.js';
export type { ActiveRaise } from './raise.js';
