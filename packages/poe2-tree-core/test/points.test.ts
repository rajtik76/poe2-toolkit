import { describe, expect, it } from 'vitest';
import { passivePointBonus, pointUsage } from '../src/index.js';
import type { AscendancyDef, ClassDef, TreeData, TreeNode } from '../src/index.js';

function node(skill: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats: [], ...extra };
}

/** A class start (0), main nodes (1-3 and 4-7, 3 free), an ascendancy start (100), a node (101), a multiple-choice option (102), a variant node (103) and a node of another ascendancy (200). */
const data: TreeData = {
  version: '1_0',
  constants: { centreInnerRadius: 130 },
  groups: {},
  nodes: {
    0: node(0, { classesStart: ['Ranger'] }),
    1: node(1),
    2: node(2, { stats: ['Grants 2 Passive Skill Points'] }),
    3: node(3, { isFreeAllocate: true }),
    4: node(4),
    5: node(5),
    6: node(6),
    7: node(7),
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
    200: node(200, { ascendancyName: 'Deadeye' }),
  },
  classes: [
    {
      name: 'Ranger',
      ascendancies: [{ id: 'Pathfinder' }, { id: 'Deadeye' }, { id: 'Path Walker', replaces: 'Pathfinder' }] as AscendancyDef[],
    } as ClassDef,
  ],
  jewelSlots: [],
  bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
};

describe('pointUsage', () => {
  it('counts as PoB: no starts, no free nodes, no multiple-choice options', () => {
    const usage = pointUsage(data, { allocated: [0, 1, 2, 3, 100, 101, 102, 103], weaponSets: { 1: 1, 2: 3 } });
    expect(usage).toEqual({ main: 2, basic: 1, ascendancy: 2, weaponSets: { 1: 1, 2: 0, 3: 1 } });
  });

  it('counts each node once', () => {
    expect(pointUsage(data, { allocated: [1, 1] }).main).toBe(1);
  });

  it('counts a set tag only on a node that costs a point', () => {
    const usage = pointUsage(data, { allocated: [1, 3, 999], weaponSets: { 1: 1, 3: 1, 999: 1 } });
    expect(usage).toEqual({ main: 1, basic: 1, ascendancy: 0, weaponSets: { 1: 1, 2: 0, 3: 0 } });
  });

  it('pays basic points only for the most used weapon set', () => {
    // 1 shared node, set I holds 3, set II 2, set III 1: 1 + 3 basic points.
    const usage = pointUsage(data, { allocated: [1, 2, 4, 5, 6, 7, 3], weaponSets: { 2: 1, 4: 1, 5: 1, 6: 2, 7: 2 } });
    expect(usage).toMatchObject({ main: 6, basic: 4, weaponSets: { 1: 3, 2: 2, 3: 0 } });
    expect(pointUsage(data, { allocated: [1, 2, 4], weaponSets: { 1: 1, 2: 2, 4: 3 } }).basic).toBe(1);
  });

  it('counts only the given ascendancy, a replacing one on the nodes it plays on', () => {
    const allocated = [100, 101, 102, 103, 200];
    expect(pointUsage(data, { allocated }).ascendancy).toBe(3);
    expect(pointUsage(data, { allocated, ascendId: 'Pathfinder' }).ascendancy).toBe(2);
    expect(pointUsage(data, { allocated, ascendId: 'Path Walker' }).ascendancy).toBe(2);
    expect(pointUsage(data, { allocated, ascendId: 'Deadeye' }).ascendancy).toBe(1);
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
