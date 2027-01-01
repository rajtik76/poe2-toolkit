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
export { fixedLevel, gemLimits } from './limits.js';
export { grantedSkillLevel, grantedSocketCount } from './granted.js';
export { characterSupportProblem, kalguuranLimit, moveProblem, moveSkill, moveSupport, skillMoveProblem, socketedSkillProblem, supportCapacity, swapSocketedSkill } from './character.js';

export {
  RANGE_QUALITY,
  bonusLines,
  bonusRange,
  qualityLines,
} from './quality.js';
export type {
  QualityStat,
  QualityBonus,
  QualityLines,
} from './quality.js';

export {
  typeExpressionMatches,
  canSupport,
  withSupportTypes,
  supportPanel,
  panelSkill,
} from './skillTypes.js';
export type {
  SkillTypes,
  SupportRule,
  SupportOptions,
  PanelSkill,
  PanelRow,
  SupportPanel,
  PanelSkillSource,
} from './skillTypes.js';

export {
  SUPPORT_ATTRIBUTE_POINTS,
  supportRequirement,
  supportBrackets,
} from './supportRequirement.js';
export type {
  SupportRequirement,
  SupportGemLike,
} from './supportRequirement.js';
