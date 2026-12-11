import { describe, expect, it } from 'vitest';
import { weaponSetCount, weaponSetPointBonus } from '../src/index.js';
import type { TreeData, TreeNode } from '../src/index.js';

function node(skill: number, stats: string[]): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats };
}

/** Manifold Master (1) as the 1.0 tree has it, a plain node (2) and Weapon Master's conversion (3). */
const data: TreeData = {
  version: '1_0',
  constants: { centreInnerRadius: 130 },
  groups: {},
  nodes: {
    1: node(1, [
      'Gain an additional Weapon Set\nSelect 1 free Weapon Mastery for each Weapon Set',
      'Martial Weapons have 20% reduced Attribute Requirements',
      '6 Passive Skill Points become Weapon Set Skill Points',
    ]),
    2: node(2, ['10% increased Melee Damage']),
    3: node(3, ['100 Passive Skill Points become Weapon Set Skill Points']),
    // A variant node whose second pick grants the set and points.
    4: {
      ...node(4, []),
      isMultipleChoiceVariant: true,
      options: [
        { id: 40, name: 'Plain', icon: '', stats: ['10% increased Melee Damage'] },
        { id: 41, name: 'Armed', icon: '', stats: ['Gain an additional Weapon Set', '2 Passive Skill Points become Weapon Set Skill Points'] },
      ],
    },
  },
  classes: [],
  jewelSlots: [],
  bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
};

describe('weaponSetCount', () => {
  it('gives two sets by default', () => {
    expect(weaponSetCount(data, [2])).toBe(2);
  });

  it('gives a third set while a node granting one is allocated', () => {
    expect(weaponSetCount(data, [2, 1])).toBe(3);
  });
});

describe('a variant node', () => {
  it('speaks through its pick', () => {
    expect(weaponSetCount(data, [4], { 4: 41 })).toBe(3);
    expect(weaponSetPointBonus(data, [4], { 4: 41 })).toBe(2);
  });

  it('counts as its first pick without one', () => {
    expect(weaponSetCount(data, [4])).toBe(2);
    expect(weaponSetPointBonus(data, [4])).toBe(0);
  });
});

describe('weaponSetPointBonus', () => {
  it('sums the passive points the allocated nodes turn into weapon-set points', () => {
    expect(weaponSetPointBonus(data, [1, 2])).toBe(6);
    expect(weaponSetPointBonus(data, [1, 3])).toBe(106);
  });

  it('is zero without such a node', () => {
    expect(weaponSetPointBonus(data, [2, 99])).toBe(0);
  });
});
