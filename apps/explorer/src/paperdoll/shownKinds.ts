import type { ShownKind } from './urlState';

/** The slots each kind adds to those the game would show, by paperdoll-extractor's ids. */
export const SHOWN_SLOTS: Readonly<Record<ShownKind, readonly string[]>> = {
  charms: ['Charm4', 'Charm5', 'Charm6'],
  limbs: ['IncursionArmLeft', 'IncursionArmRight', 'IncursionLegLeft', 'IncursionLegRight'],
};
