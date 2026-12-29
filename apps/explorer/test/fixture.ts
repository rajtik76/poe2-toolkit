import { classCatalog } from '@poe2-toolkit/tree-core';
import type { CatalogClass, QuestReward } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';

/** A miniature tree-extractor export: a Ranger start, three main-tree nodes and a Pathfinder disc. */
export function rawTree(): GggTreeJson {
  return {
    groups: {
      '1': { x: 1308.1, y: -3294.7, orbits: [0], nodes: [50459] },
      '3': { x: 0, y: 0, orbits: [0, 1], nodes: [200, 300, 400] },
      '9': { x: 15000, y: 1600, orbits: [0, 1], nodes: [16, 17] },
    },
    nodes: {
      '50459': {
        skill: 50459,
        group: 1,
        orbit: 0,
        orbitIndex: 0,
        x: 1308.1,
        y: -3294.7,
        out: [200],
        name: 'RANGER',
        icon: 'Art/start.png',
        stats: [],
        classStartIndex: [0],
      },
      '200': {
        skill: 200,
        group: 3,
        orbit: 1,
        orbitIndex: 0,
        x: 0,
        y: -162,
        out: [300],
        name: 'Swift Hunter',
        icon: 'Art/notable.png',
        stats: ['10% increased Movement Speed'],
        isNotable: true,
        activeEffectImage: 'Art/notable-pattern',
      },
      '300': {
        skill: 300,
        group: 3,
        orbit: 1,
        orbitIndex: 3,
        x: 162,
        y: 0,
        out: [400],
        name: 'Life',
        icon: 'Art/life.png',
        stats: ['+10 to maximum Life'],
      },
      '400': {
        skill: 400,
        group: 3,
        orbit: 1,
        orbitIndex: 6,
        x: 0,
        y: 162,
        name: 'Iron Will',
        icon: 'Art/keystone.png',
        stats: ['Strength applies to Spell Damage'],
        isKeystone: true,
      },
      '16': {
        skill: 16,
        group: 9,
        orbit: 0,
        orbitIndex: 0,
        x: 15000,
        y: 1600,
        out: [17],
        name: 'Pathfinder',
        icon: 'Art/ascend.png',
        stats: [],
        ascendancyId: 'Ranger3',
        isAscendancyStart: true,
      },
      '17': {
        skill: 17,
        group: 9,
        orbit: 1,
        orbitIndex: 0,
        x: 15000,
        y: 1400,
        name: 'Running Assault',
        icon: 'Art/ascend-notable.png',
        stats: ['30% increased Movement Speed'],
        grantedSkill: 'SkillGemTestSprint',
        ascendancyId: 'Ranger3',
        isNotable: true,
      },
    },
    classes: [
      {
        name: 'Ranger',
        base_str: 7,
        base_dex: 15,
        base_int: 7,
        image: 'Art/ranger.png',
        ascendancies: [{ id: 'Ranger3', name: 'Pathfinder' }],
      },
      {
        name: 'Witch',
        base_str: 7,
        base_dex: 7,
        base_int: 15,
        image: 'Art/witch.png',
        ascendancies: [],
      },
    ],
    jewelSlots: [],
    min_x: -500,
    min_y: -4000,
    max_x: 16000,
    max_y: 2000,
  };
}

/** A quest reward without a choice, and one with two: the first has an icon of its own, the second the reward's. */
export const QUEST_REWARDS: QuestReward[] = [
  { skill: 34570, name: 'Head of the Winter Wolf', stats: ['+10% to Cold Resistance'], x: 583.6, y: -1512.6, icon: 'Art/Wolf', unlockText: 'Unlocked in Act 1', description: 'Find Beira in Clearfell' },
  { skill: 52660, name: 'Venom Draught', stats: [], x: 1029.7, y: 1257.5, icon: 'Art/Potion' },
  { skill: 51539, name: 'Venom Draught of Stone', stats: ['25% increased Stun Threshold'], choiceOf: 52660, icon: 'Art/PotionRed' },
  { skill: 1322, name: 'Venom Draught of the Veil', stats: ['30% increased Elemental Ailment Threshold'], choiceOf: 52660, icon: 'Art/Potion' },
];

/** The classes.json tree-extractor writes for {@link rawTree}. */
export function classesJson(): CatalogClass[] {
  return classCatalog(normalizeGggTree(rawTree(), 'fixture'));
}
