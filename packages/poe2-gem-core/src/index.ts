/** `@poe2-toolkit/gem-core`: a skill as a player has it, its support sockets with the supports in them, which support goes where, and what a character's supports take of its capacity, by the game's data. No DOM. */

export type {
  CapacityUse,
  CoreGem,
  GemCoreData,
  SkillInstance,
  SkillSource,
  SupportCapacity,
  SupportCharacter,
  SupportPlace,
  SupportProblem,
} from './types.js';
export { newSkill, socketSupport, supportProblem, unsocketSupport, withSupportSockets } from './skills.js';
export { characterSupportProblem, kalguuranLimit, moveProblem, moveSupport, supportCapacity } from './character.js';
