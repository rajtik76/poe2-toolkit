/** `@poe2-toolkit/paperdoll-core`: the items a character wears, by the game's rules: which slot takes which item, the off hand beside a two-handed weapon, the charm slots a belt opens. No geometry (that is `@poe2-toolkit/paperdoll-scene`), no DOM. */

export type {
  DollAugmentRules,
  DollItem,
  DollMod,
  DollSlot,
  DollTattooSocket,
  Equipment,
  OffHandRule,
  PaperdollCoreData,
  SlotProblem,
  TattooProblem,
  UnshownItem,
  WornEquipment,
  WornItem,
  WornOptions,
  WornSlot,
  WornTattoo,
} from './types.js';
export { tattooProblem, tattooStats, wornTattoos } from './tattoos.js';
export { charmSlots, equipmentOffHandRules, shownSlots, slotTakes, wornEquipment } from './worn.js';
export { equipmentStats } from './equipmentStats.js';
export type { EquipmentStat, EquipmentStatsData, EquipmentStatsOptions, EquipmentStatSource } from './equipmentStats.js';
export { characterAttributes } from './attributes.js';
export type { Attribute, AttributeTotal, CharacterAttributes } from './attributes.js';
export { characterResistances } from './resistances.js';
export type { CharacterResistances, CharacterResistancesOptions, Resistance, ResistanceTotal } from './resistances.js';
