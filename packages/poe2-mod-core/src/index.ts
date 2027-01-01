/** `@poe2-toolkit/mod-core`: the rules of modifiers over the data mod-extractor gives: what rolls on an item, tiers, sources, and the raw values behind an item's lines. No DOM, no Node. */

export {
  spawnWeight,
  spawnLevel,
  canRoll,
  enchantmentKind,
  canCorrupt,
  isDesecrated,
  isBloodforged,
  canBloodforge,
  isVaalUnique,
  canDesecrate,
  boneFits,
  sourceFits,
  goesOn,
  fitsItemLevel,
  rollWeight,
  essenceSources,
  liquidEmotionSources,
  genesisTreeSources,
  stonefistSources,
  checkModSources,
  gameTier,
  modLadders,
  AFFIX_LIMITS,
  MOD_COUNTS,
  countedMod,
  addableMods,
  rollValues,
  rollMods,
} from './rolls.js';
export type {
  RollItem,
  RollMod,
  Bone,
  ModSource,
  EssenceMod,
  LiquidEmotionMod,
  TransformedMod,
  ModSourceProblem,
  ModSourceIssue,
  ModLadders,
  AffixRarity,
  AffixLimits,
  AffixMod,
  AddableOptions,
  RollableMod,
  RollOptions,
  RolledMod,
} from './rolls.js';

export {
  rawModValues,
} from './values.js';
export type {
  ValueMod,
} from './values.js';
