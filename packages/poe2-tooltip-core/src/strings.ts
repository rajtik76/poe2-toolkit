/**
 * The game's UI texts a tooltip reads, by what they are for. Each value is a `ClientStrings.Id`; the extractor keeps
 * these rows and nothing else.
 */

import type { TooltipData } from './types.js';

export const TOOLTIP_STRINGS = {
  level: 'Level',
  tier: 'Tier',
  requires: 'ItemRequirementsLabel',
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
  attackDamage: 'ItemDisplaySkillGemAttackDamageEffectiveness',
  ofBase: 'PercentageOfBase',
  castTime: 'ItemDisplaySkillGemCastTime',
  seconds: 'ItemDisplaySkillGemCastTimeValue',
  critChance: 'ItemDisplaySkillGemCriticalStrikeChance',
  quality: 'ItemDescriptionGemQualityStatDivider',
  activeGem: 'ItemDescriptionActiveSkillGem',
  supportGem: 'ItemDescriptionSupportSkillGem',
  metaGem: 'ItemDescriptionMetaSkillGem',
  stackSize: 'ItemDisplayStackSize',
  limitedTo: 'JewelItemLimit',
  augmentDescription: 'ItemDescriptionSoulCore',
  socketBound: 'SoulCoreCannotBeRemoved',
  bonded: 'ItemDisplayShamanOnly',
} as const;

export type TooltipString = keyof typeof TOOLTIP_STRINGS;

/**
 * The game's text for `name`, its `{0}`, `{1}`, ... filled from `values`.
 *
 * @throws when the data lacks the text: tooltip data from before gem tooltips.
 */
export function clientString(name: TooltipString, data: TooltipData, ...values: string[]): string {
  const id = TOOLTIP_STRINGS[name];

  if (!Object.hasOwn(data.strings ?? {}, id)) {
    throw new Error(`no client string "${id}"`);
  }

  return data.strings[id]!.replace(/\{(\d+)\}/g, (slot, index: string) => values[Number(index)] ?? slot);
}
