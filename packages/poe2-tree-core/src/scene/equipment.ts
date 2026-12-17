/** What the allocated passives let a character equip: the third weapon set, the third ring, an off hand beside a two-handed weapon. */

import type { BuildAllocation, TreeData } from '../types.js';
import { nodeShower } from './shownNode.js';

/**
 * A passive that lets an off hand beside a two-handed weapon, as paperdoll-core's `OffHandRule` names it: Giant's Blood,
 * Lord of the Wilds, Instruments of Power, Arcane Archery.
 */
export type EquipmentRule = 'giantsBlood' | 'lordOfTheWilds' | 'instrumentsOfPower' | 'arcaneArchery';

/** What a character can equip by its passives, in the shape of paperdoll-core's `SceneOptions`. */
export interface EquipmentOptions {
  /** 3 with a node that gives a third weapon set (the Druid's Manifold Master), else 2. */
  weaponSets: 2 | 3;
  /** A node that gives a third ring slot (the Ritualist's Unfurled Finger). */
  thirdRing: boolean;
  /** The passives that let an off hand beside a two-handed weapon, in the order of {@link EQUIPMENT_RULES}. */
  offHandRules: EquipmentRule[];
}

/** Each rule by the stat the game gives it with (`PassiveSkills.Stats`), in the order the result lists them. */
export const EQUIPMENT_RULES: readonly { rule: EquipmentRule; stat: string }[] = [
  { rule: 'giantsBlood', stat: 'keystone_giants_blood' },
  { rule: 'lordOfTheWilds', stat: 'keystone_lord_of_the_wilds' },
  { rule: 'instrumentsOfPower', stat: 'can_equip_staff_with_focus' },
  { rule: 'arcaneArchery', stat: 'keystone_arcane_archery' },
];

/** The stat of a node that gives a third weapon set, and of one that gives a third ring slot. */
const THIRD_WEAPON_SET = 'enable_third_weapon_set';
const THIRD_RING = 'enable_ring_slot_3';

/**
 * What the allocated nodes let the character equip, read from their stats by id (`TreeNode.statIds`, from
 * tree-extractor): a node as the build shows it (a class's override, a variant node's pick), so a pick that gives one
 * counts. Hand it to paperdoll-core's `buildScene` as its options. A tree without `statIds` (GGG's export) gives none.
 */
export function equipmentOptions(data: TreeData, allocation: BuildAllocation): EquipmentOptions {
  const show = nodeShower(data, allocation);
  const stats = new Set(
    allocation.allocated.flatMap((skill) => {
      const node = data.nodes[skill];

      return node === undefined ? [] : (show(node).statIds ?? []);
    }),
  );

  return {
    weaponSets: stats.has(THIRD_WEAPON_SET) ? 3 : 2,
    thirdRing: stats.has(THIRD_RING),
    offHandRules: EQUIPMENT_RULES.filter(({ stat }) => stats.has(stat)).map(({ rule }) => rule),
  };
}
