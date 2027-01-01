/**
 * The game's UI texts a tooltip reads, by what they are for. Each value is a `ClientStrings.Id`; the extractor keeps
 * these rows and nothing else.
 */

import { missingData } from './problems.js';
import type { TooltipData } from './types.js';

export const TOOLTIP_STRINGS = {
  level: 'Level',
  levelFromGem: 'ItemDisplaySkillGemLevelFromGem',
  levelsFromGem: 'ItemDisplaySkillGemLevelsFromGem',
  levelFromGemMax: 'ItemDisplaySkillGemLevelFromGemMaxLevel',
  levelsFromGemMax: 'ItemDisplaySkillGemLevelsFromGemMaxLevel',
  levelFromGlobalModifiers: 'ItemDisplaySkillGemPlusLevelFromGlobalStats',
  levelsFromGlobalModifiers: 'ItemDisplaySkillGemPlusLevelsFromGlobalStats',
  levelLostToGlobalModifiers: 'ItemDisplaySkillGemMinusLevelFromGlobalStats',
  levelsLostToGlobalModifiers: 'ItemDisplaySkillGemMinusLevelsFromGlobalStats',
  levelFromCorruption: 'ItemDisplaySkillGemPlusLevelFromCorruption',
  levelsFromCorruption: 'ItemDisplaySkillGemPlusLevelsFromCorruption',
  levelLostToCorruption: 'ItemDisplaySkillGemMinusLevelFromCorruption',
  levelsLostToCorruption: 'ItemDisplaySkillGemMinusLevelsFromCorruption',
  requires: 'ItemRequirementsLabel',
  category: 'SupportFamilyDisplayString',
  supportRequirements: 'SupportGemRequirementsLabel',
  str: 'SupportGemCountShortStrength',
  dex: 'SupportGemCountShortDexterity',
  int: 'SupportGemCountShortIntelligence',
  costAndReservationMultiplier: 'ItemDisplaySkillGemCostAndReservationMultiplier',
  costMultiplier: 'ItemDisplaySkillGemCostMultiplier',
  reservationMultiplier: 'ItemDisplaySkillGemReservationMultiplier',
  reservation: 'ItemDisplaySkillGemManaReserved',
  supportReservation: 'ItemDisplaySkillGemReservationFromSupport',
  spirit: 'ItemDisplayGemReservationSpirit',
  cost: 'ItemDisplaySkillGemManaCost',
  cooldown: 'ItemDisplaySkillGemCooldownTime',
  cooldownValue: 'ItemDisplaySkillGemCooldownValue',
  cooldownUses: 'ItemDisplaySkillGemCooldownValueCount',
  attackSpeed: 'ItemDisplaySkillGemAttackSpeedMultiplier',
  attackTime: 'ItemDisplaySkillGemAttackTimeOverride',
  addedAttackTime: 'ItemDisplaySkillGemAddedAttackTime',
  attackDamage: 'ItemDisplaySkillGemAttackDamageEffectiveness',
  ofBase: 'PercentageOfBase',
  castTime: 'ItemDisplaySkillGemCastTime',
  useTime: 'ItemDisplaySkillGemUseTime',
  instant: 'SkillIsInstant',
  seconds: 'ItemDisplaySkillGemCastTimeValue',
  critChance: 'ItemDisplaySkillGemCriticalStrikeChance',
  quality: 'ItemDescriptionGemQualityStatDivider',
  activeGem: 'ItemDescriptionActiveSkillGem',
  supportGem: 'ItemDescriptionSupportSkillGem',
  metaGem: 'ItemDescriptionMetaSkillGem',
  stackSize: 'ItemDisplayStackSize',
  limitedTo: 'JewelItemLimit',
  historicLimit: 'HistoricJewelLimit',
  radius: 'JewelRadiusLabel',
  radiusVariable: 'JewelRadiusVariable',
  radiusSmall: 'ModStatJewelAddToSmall',
  radiusNotable: 'ModStatJewelAddToNotable',
  augmentDescription: 'ItemDescriptionSoulCore',
  socketBound: 'SoulCoreCannotBeRemoved',
  bonded: 'ItemDisplayShamanOnly',
  supportable: 'SupportGemUtilityPopupTitle',
  unsupportable: 'UnsupportableSkills',
  itemQuality: 'Quality',
  physicalDamage: 'ItemDisplayWeaponPhysicalDamage',
  fireDamage: 'ItemDisplayWeaponFireDamage',
  coldDamage: 'ItemDisplayWeaponColdDamage',
  lightningDamage: 'ItemDisplayWeaponLightningDamage',
  chaosDamage: 'ItemDisplayWeaponChaosDamage',
  damageRange: 'ItemDisplayWeaponDamageRange',
  weaponCritChance: 'ItemDisplayWeaponCriticalStrikeChance',
  attacksPerSecond: 'ItemDisplayWeaponAttacksPerSecond',
  reloadTime: 'ItemDisplayWeaponReloadTime',
  blockChance: 'ItemDisplayShieldBlockChance',
  armour: 'ItemDisplayArmourArmour',
  evasion: 'ItemDisplayArmourEvasionRating',
  energyShield: 'ItemDisplayArmourEnergyShield',
  ward: 'ItemDisplayArmourWard',
  spiritValue: 'ItemDisplaySpiritValue',
  percentage: 'Percentage',
  strength: 'StrengthShort',
  dexterity: 'DexterityShort',
  intelligence: 'IntelligenceShort',
  corrupted: 'ItemPopupCorrupted',
  twiceCorrupted: 'ItemPopupDoubleCorrupted',
  sanctified: 'ItemPopupSanctified',
  mirrored: 'ItemPopupMirrored',
  hinekorasLock: 'ItemPopupHinekorasLockFunctionText',
  unmodifiable: 'ItemPopupUnmodifiable',
  grantedSkill: 'ItemDisplayGrantedSkill',
  grantedSkillNoLevel: 'ItemDisplayGrantedSkillNoScaling',
  lifeRecovery1: 'ItemDisplayFlaskLifeRecovery1Second',
  lifeRecoveryN: 'ItemDisplayFlaskLifeRecoveryNSeconds',
  manaRecovery1: 'ItemDisplayFlaskManaRecovery1Second',
  manaRecoveryN: 'ItemDisplayFlaskManaRecoveryNSeconds',
  lifeRecoveryPer1: 'ItemDisplayFlaskLifeRecoveryPer1Second',
  lifeRecoveryPerN: 'ItemDisplayFlaskLifeRecoveryPerNSeconds',
  manaRecoveryPer1: 'ItemDisplayFlaskManaRecoveryPer1Second',
  manaRecoveryPerN: 'ItemDisplayFlaskManaRecoveryPerNSeconds',
  lasts1: 'ItemDisplayFlaskBuffDuration1Second',
  lastsN: 'ItemDisplayFlaskBuffDurationNSeconds',
  chargesUsed1: 'ItemDisplayChargesConsumptionOnUse1Charge',
  chargesUsedN: 'ItemDisplayChargesConsumptionOnUseNCharges',
  charges1: 'ItemDisplayCharges1Charge',
  chargesN: 'ItemDisplayChargesNCharges',
  flaskDescription: 'ItemDescriptionFlask',
  charmDescription: 'ItemDescriptionFlaskUtility1',
  jewelDescription: 'ItemDescriptionPassiveJewel',
  desecrationsLeft1: 'ItemDisplayNumDesecrationsRemaining1',
  desecrationsLeftN: 'ItemDisplayNumDesecrationsRemainingN',
  unstableDesecration: 'ItemDisplayDesecrationMakesItemUnstable',
  grantedSkillMaxLevel: 'ItemDisplayGrantsSkillModified',
  itemLevel: 'ItemDisplayStringItemLevel',
  prefix: 'UnifiedCraftingCategoryPrefix',
  suffix: 'UnifiedCraftingCategorySuffix',
  implicit: 'UnifiedCraftingCategoryImplicit',
  unique: 'ItemDisplayStringUnique',
  selectOption: 'PassiveSkillMultiSelectionNodePopupDescription',
  reselectOption: 'PassiveSkillMultiSelectionReallocatableNodePopupDescription',
  unallocated: 'PassiveNodeUnallocated',
} as const;

export type TooltipString = keyof typeof TOOLTIP_STRINGS;

/** Whether the data has the game's text for `name`: tooltip data from before a text was added lacks it. */
export function hasClientString(name: TooltipString, data: TooltipData): boolean {
  return Object.hasOwn(data.strings ?? {}, TOOLTIP_STRINGS[name]);
}

/**
 * The game's text for `name`, its `{0}`, `{1}`, ... filled from `values`, and its doubled braces read as one: the game
 * writes a literal brace as `{{`, so `<underline>{{Level {1} {0}}}` becomes `<underline>{Level 5 Firebolt}`.
 *
 * @throws when the data lacks the text: tooltip data from before gem tooltips.
 */
export function clientString(name: TooltipString, data: TooltipData, ...values: string[]): string {
  const id = TOOLTIP_STRINGS[name];

  if (!hasClientString(name, data)) {
    throw missingData(`no client string "${id}"`, 'data.strings', id);
  }

  return data.strings[id]!.replace(/\{\{|\}\}|\{(\d+)\}/g, (slot, index: string | undefined) =>
    index === undefined ? slot[0]! : values[Number(index)] ?? slot);
}
