/** `@poe2-toolkit/gem-core`: a skill as a player has it, its support sockets with the supports in them, which support goes where, and what a character's supports take of its capacity, by the game's data. No DOM. */

export type {
  CapacityUse,
  CoreGem,
  GemCoreData,
  GemLimits,
  GrantedSkillData,
  LimitedGem,
  SkillInstance,
  SkillMoveOptions,
  SocketedSkillProblem,
  SkillMoveProblem,
  SkillSlot,
  SkillSource,
  SupportCapacity,
  SupportCharacter,
  SupportPlace,
  SupportProblem,
} from './types.js';
export { newSkill, panelSkills, socketSupport, supportProblem, unsocketSupport, withSupportSockets } from './skills.js';
export type { PanelSkillsSource } from './skills.js';
export { gemLimits } from './limits.js';
export { grantedSkillLevel, grantedSocketCount } from './granted.js';
export { characterSupportProblem, kalguuranLimit, moveProblem, moveSkill, moveSupport, skillMoveProblem, socketedSkillProblem, supportCapacity, swapSocketedSkill } from './character.js';
