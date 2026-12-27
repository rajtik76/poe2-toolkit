/** What the allocated passives and the jewels in them let a character equip: the third weapon set, the third ring, more charms, an off hand beside a two-handed weapon. */

import { plainText } from '../markup.js';
import type { BuildAllocation, QuestReward, TreeData, TreeNode } from '../types.js';
import { nodeShower } from './shownNode.js';

/**
 * A passive that lets an off hand beside a two-handed weapon, as paperdoll-core's `OffHandRule` names it: Giant's Blood,
 * Lord of the Wilds, Instruments of Power, Arcane Archery.
 */
export type EquipmentRule = 'giantsBlood' | 'lordOfTheWilds' | 'instrumentsOfPower' | 'arcaneArchery';

/** What a character can equip by its passives, in the shape of paperdoll-core's `WornOptions`. */
export interface EquipmentOptions {
  /** 3 with a node that gives a third weapon set (Master at Arms' Manifold Master), else 2. */
  weaponSets: 2 | 3;
  /** A node that gives a third ring slot (the Ritualist's Unfurled Finger). */
  thirdRing: boolean;
  /** The charm slots the passives add, summed ("+1 Charm Slot": Hunter's Talisman, Intricate Sigils, a quest's Kabala Clan Relic). */
  charmSlots: number;
  /** The passives, a jewel's keystone among them, that let an off hand beside a two-handed weapon, in the order of {@link EQUIPMENT_RULES}. */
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

/** The line of a node that adds charm slots. */
const CHARM_SLOTS = /^\+(\d+) charm slots?$/i;

/**
 * The quest rewards a build has (`TreeData.questRewards`, which are not among the nodes): one it lists as allocated, and the
 * picked choice of one it lists. A choice listed both ways is one reward.
 */
function takenRewards(data: TreeData, { allocated, variantChoices }: BuildAllocation): QuestReward[] {
  const listed = new Set(allocated);

  return (data.questRewards ?? []).filter(({ skill, choiceOf }) =>
    listed.has(skill) || (choiceOf !== undefined && listed.has(choiceOf) && variantChoices?.[choiceOf] === skill));
}

/**
 * The keystones the socketed jewels give, as Flesh Crucible gives Giant's Blood: a line that is a keystone's name alone, as
 * the game writes each modifier that gives one. Only a jewel in an allocated socket counts: the game puts none in another.
 */
function jewelKeystones(data: TreeData, { allocated, jewels = {} }: BuildAllocation): TreeNode[] {
  const lines = new Set(allocated.flatMap((socket) => jewels[socket]?.mods ?? []).flatMap((mod) => plainText(mod).split('\n')));

  return lines.size === 0 ? [] : Object.values(data.nodes).filter((node) => node.isKeystone && lines.has(node.name));
}

/**
 * What the allocated nodes, the quest rewards among them and the keystones of the jewels socketed in them let the character equip, read from their stats by id (`TreeNode.statIds`, from
 * tree-extractor), the charm slots from their lines: a node as the build shows it (a class's override, a variant node's pick), so a pick that gives one
 * counts. Hand it to paperdoll-core's `buildScene` as its options. A tree without `statIds` (GGG's export) gives the charm slots alone.
 */
export function equipmentOptions(data: TreeData, allocation: BuildAllocation): EquipmentOptions {
  const show = nodeShower(data, allocation);
  const nodes = allocation.allocated.flatMap((skill) => {
    const node = data.nodes[skill];

    return node === undefined ? [] : [show(node)];
  });
  const shown = [...nodes, ...takenRewards(data, allocation), ...jewelKeystones(data, allocation)];
  const stats = new Set(shown.flatMap((node) => node.statIds ?? []));

  return {
    weaponSets: stats.has(THIRD_WEAPON_SET) ? 3 : 2,
    thirdRing: stats.has(THIRD_RING),
    charmSlots: shown.flatMap((node) => node.stats).reduce((sum, line) => sum + Number(CHARM_SLOTS.exec(line)?.[1] ?? 0), 0),
    offHandRules: EQUIPMENT_RULES.filter(({ stat }) => stats.has(stat)).map(({ rule }) => rule),
  };
}
