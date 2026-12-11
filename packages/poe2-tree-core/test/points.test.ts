import { describe, expect, it } from 'vitest';
import { passivePointBonus, pointUsage } from '../src/index.js';
import type { TreeData, TreeNode } from '../src/index.js';

function node(skill: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats: [], ...extra };
}

/** A class start (0), three main nodes (1-3, 3 free), an ascendancy start (100), a node (101), a multiple-choice option (102) and a variant node (103). */
const data: TreeData = {
  version: '1_0',
  constants: { centreInnerRadius: 130 },
  groups: {},
  nodes: {
    0: node(0, { classesStart: ['Ranger'] }),
    1: node(1),
    2: node(2, { stats: ['Grants 2 Passive Skill Points'] }),
    3: node(3, { isFreeAllocate: true }),
    100: node(100, { ascendancyName: 'Pathfinder', isAscendancyStart: true }),
    101: node(101, { ascendancyName: 'Pathfinder', stats: ['Grants 1 Passive Skill Point'] }),
    102: node(102, { ascendancyName: 'Pathfinder', isMultipleChoiceOption: true }),
    103: node(103, {
      ascendancyName: 'Pathfinder',
      isMultipleChoiceVariant: true,
      options: [
        { id: 900, name: 'Path of the Sorceress', icon: '', stats: ["Can Allocate Passive Skills from the Sorceress's starting point", 'Grants 4 Passive Skill Points'] },
        { id: 901, name: 'Path of the Warrior', icon: '', stats: ["Can Allocate Passive Skills from the Warrior's starting point"] },
      ],
    }),
  },
  classes: [],
  jewelSlots: [],
  bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
};

describe('pointUsage', () => {
  it('counts as PoB: no starts, no free nodes, no multiple-choice options', () => {
    const usage = pointUsage(data, { allocated: [0, 1, 2, 3, 100, 101, 102, 103], weaponSets: { 1: 1, 2: 3 } });
    expect(usage).toEqual({ main: 2, ascendancy: 2, weaponSets: { 1: 1, 2: 0, 3: 1 } });
  });

  it('counts each node once', () => {
    expect(pointUsage(data, { allocated: [1, 1] }).main).toBe(1);
  });

  it('counts a set tag only on a node that costs a point', () => {
    const usage = pointUsage(data, { allocated: [1, 3, 999], weaponSets: { 1: 1, 3: 1, 999: 1 } });
    expect(usage).toEqual({ main: 1, ascendancy: 0, weaponSets: { 1: 1, 2: 0, 3: 0 } });
  });
});

describe('passivePointBonus', () => {
  it('sums "Grants N Passive Skill Point(s)" of the allocated nodes', () => {
    expect(passivePointBonus(data, [1, 2, 101])).toBe(3);
  });

  it('counts a repeated node once', () => {
    expect(passivePointBonus(data, [2, 2])).toBe(2);
  });

  it('reads a variant node through its pick, the first one by default', () => {
    expect(passivePointBonus(data, [103])).toBe(4);
    expect(passivePointBonus(data, [103], { 103: 901 })).toBe(0);
  });
});
