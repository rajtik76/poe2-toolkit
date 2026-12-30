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
