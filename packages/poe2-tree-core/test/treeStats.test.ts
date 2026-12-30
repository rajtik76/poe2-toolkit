import { describe, expect, it } from 'vitest';
import { treeStats } from '../src/index.js';
import type { ClassDef, TreeData, TreeNode } from '../src/index.js';

const node = (skill: number, name: string, extra: Partial<TreeNode> = {}): TreeNode => ({
  skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name, icon: '', stats: [], ...extra,
});

const DATA = {
  nodes: {
    1: node(1, 'Strength', { statIds: ['base_strength', 'armour_+%'], statValues: [8, 10] }),
    2: node(2, 'Attribute', {
      isAttribute: true,
      statIds: ['display_passive_attribute_text'],
      statValues: [5],
      options: [{ id: 20, name: 'Strength', icon: '', stats: [], statIds: ['base_strength'], statValues: [5] }],
    }),
    3: node(3, 'Socket', { isJewelSocket: true }),
    4: node(4, 'Plain'),
    5: node(5, 'Of the Witch', { statIds: ['mana'], statValues: [7] }),
  },
  questRewards: [
    { skill: 40, name: 'Draught', stats: [], icon: '', unlockText: '', description: '' },
    { skill: 41, name: 'Draught of Stone', stats: [], statIds: ['stun_threshold_+%'], statValues: [25], choiceOf: 40, icon: '', unlockText: '', description: '' },
  ],
  classes: [{ id: 0, name: 'Witch', startNode: 4, ascendancies: [], overridePairs: { 4: 5 } } as unknown as ClassDef],
  jewelSlots: [3],
} as unknown as TreeData;

const passive = (skill: number, name: string) => ({ kind: 'passive' as const, skill, name });

describe('treeStats', () => {
  it('gives each value of the allocated passives as the build shows them, with the passive', () => {
    expect(treeStats(DATA, { classId: 0, allocated: [1, 2, 4, 999], attributeChoices: { 2: 'str' } })).toEqual([
      { stat: 'base_strength', value: 8, source: passive(1, 'Strength') },
      { stat: 'armour_+%', value: 10, source: passive(1, 'Strength') },
      { stat: 'base_strength', value: 5, source: passive(2, 'Strength') },
      { stat: 'mana', value: 7, source: passive(4, 'Of the Witch') },
    ]);
  });

  it('leaves out the passives of the weapon sets not held', () => {
    const build = { allocated: [1, 5], weaponSets: { 1: 2 as const } };
    const skills = (weaponSet?: 1 | 2) => treeStats(DATA, build, weaponSet === undefined ? {} : { weaponSet }).map(({ stat }) => stat);

    expect(skills()).toEqual(['mana']);
    expect(skills(1)).toEqual(['mana']);
    expect(skills(2)).toEqual(['base_strength', 'armour_+%', 'mana']);
  });

  it('adds the passives items grant, once with an allocated one', () => {
    expect(treeStats(DATA, { allocated: [5] }, { granted: [5, 1] }).map(({ value }) => value)).toEqual([7, 8, 10]);
  });

  it('gives a taken quest reward by its pick', () => {
    expect(treeStats(DATA, { allocated: [40], variantChoices: { 40: 41 } })).toEqual([
      { stat: 'stun_threshold_+%', value: 25, source: { kind: 'quest', skill: 41, name: 'Draught of Stone' } },
    ]);
  });

  it('gives what the jewels in the allocated sockets do, each with its own source', () => {
    const jewels = { 3: [{ stat: 'life', value: 5, source: 'a mod' }], 9: [{ stat: 'life', value: 1, source: 'nowhere' }] };

    expect(treeStats(DATA, { allocated: [3] }, { jewels })).toEqual([{ stat: 'life', value: 5, source: { kind: 'jewel', socket: 3, source: 'a mod' } }]);
    expect(treeStats(DATA, { allocated: [] }, { jewels })).toEqual([]);
  });

  it('counts the jewel in a socket an item grants, once with an allocated one', () => {
    const jewels = { 3: [{ stat: 'life', value: 5, source: 'a mod' }] };
    const given = [{ stat: 'life', value: 5, source: { kind: 'jewel', socket: 3, source: 'a mod' } }];

    expect(treeStats(DATA, { allocated: [] }, { jewels, granted: [3] })).toEqual(given);
    expect(treeStats(DATA, { allocated: [3] }, { jewels, granted: [3] })).toEqual(given);
  });

  it('counts a passive and a jewel once though the allocation lists the node twice', () => {
    const jewels = { 3: [{ stat: 'life', value: 5, source: 'a mod' }] };

    expect(treeStats(DATA, { allocated: [3, 5, 3, 5] }, { jewels }).map(({ stat }) => stat)).toEqual(['mana', 'life']);
  });

  it("keeps the mark of what a jewel gives to the passives in its radius", () => {
    const jewels = { 3: [{ stat: 'life', value: 5, source: 'a mod', radiusPassives: 'notable' as const }] };

    expect(treeStats(DATA, { allocated: [3] }, { jewels })).toEqual([{ stat: 'life', value: 5, source: { kind: 'jewel', socket: 3, source: 'a mod' }, radiusPassives: 'notable' }]);
  });

  it('throws for a tree that does not say what its stats are worth', () => {
    expect(() => treeStats({ ...DATA, nodes: { 4: DATA.nodes[4]! } }, { allocated: [4] })).toThrow('no statValues');
  });
});
