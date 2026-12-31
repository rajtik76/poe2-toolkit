/** A node as a build has it ({@link passiveNode}, {@link passiveNodes}) and its kind ({@link classifyNode}). */

import { describe, expect, it } from 'vitest';
import { classifyNode, passiveNode, passiveNodes } from '../src/index.js';
import type { AscendancyDef, ClassDef, NodeKind, TreeData, TreeNode } from '../src/index.js';

function node(skill: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: `Node ${skill}`, icon: `Art/${skill}.png`, stats: [], ...extra };
}

function data(): TreeData {
  return {
    version: '1_0',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      1: node(1, { classesStart: ['Witch'] }),
      2: node(2, { isNotable: true }),
      3: node(3, { isJewelSocket: true }),
      4: node(4, {
        isAttribute: true,
        options: [{ id: 41, name: 'Intelligence', stats: ['+5 to Intelligence'], icon: 'Art/int.png' }],
      }),
      5: node(5, { isJewelSocket: true, noRadius: true }),
      6: node(6, { group: -1 }),
      7: node(7, { conditional: true, unlockNodes: [2] }),
      100: node(100, { ascendancyName: 'Lich', isAscendancyStart: true }),
    },
    classes: [
      { name: 'Witch', id: 0, startNode: 1, ascendancies: [{ id: 'Lich' } as unknown as AscendancyDef] } as unknown as ClassDef,
    ],
    jewelSlots: [3],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

describe('classifyNode', () => {
  const kinds: [NodeKind, Partial<TreeNode>][] = [
    ['normal', {}],
    ['normal', { classesStart: [] }],
    ['notable', { isNotable: true }],
    ['keystone', { isKeystone: true }],
    ['mastery', { isMastery: true }],
    ['jewel', { isJewelSocket: true }],
    ['attribute', { isAttribute: true }],
    ['classStart', { classesStart: ['Ranger'] }],
    ['ascendancyStart', { ascendancyName: 'Lich', isAscendancyStart: true }],
    ['ascendancyNormal', { ascendancyName: 'Lich' }],
    ['ascendancyNotable', { ascendancyName: 'Lich', isNotable: true }],
  ];

  it.each(kinds)('gives %s for %o', (kind, flags) => {
    expect(classifyNode(node(1, flags))).toBe(kind);
  });
});

describe('passiveNode', () => {
  const tree = data();

  it('gives nothing for an unknown id', () => {
    expect(passiveNode(tree, 999)).toBeUndefined();
  });

  it('gives the base node, unallocated, without a build', () => {
    expect(passiveNode(tree, 2)).toEqual({ skill: 2, kind: 'notable', node: tree.nodes[2], allocated: false, visible: true });
  });

  it('shows the pick of the build, the kind the base node\'s', () => {
    const passive = passiveNode(tree, 4, { allocated: [4], attributeChoices: { 4: 'int' } });

    expect(passive).toMatchObject({ kind: 'attribute', allocated: true, node: { skill: 4, name: 'Intelligence', icon: 'Art/int.png' } });
  });

  it('gives the weapon set of an allocated node only', () => {
    const allocation = { allocated: [2], weaponSets: { 2: 1, 3: 2 } } as const;
    const build = { ...allocation, allocated: [...allocation.allocated] };

    expect(passiveNode(tree, 2, build)?.weaponSet).toBe(1);
    expect(passiveNode(tree, 3, build)).not.toHaveProperty('weaponSet');
    expect(passiveNode(tree, 4, { allocated: [4] })).not.toHaveProperty('weaponSet');
  });

  it('gives the jewel in a socket', () => {
    const jewel = { name: 'Oblivion Glisten', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelInt', mods: [] };

    expect(passiveNode(tree, 3, { allocated: [3], jewels: { 3: jewel } })?.jewel).toBe(jewel);
    expect(passiveNode(tree, 2, { allocated: [3], jewels: { 3: jewel } })).not.toHaveProperty('jewel');
  });

  it("counts the active ascendancy's start as allocated", () => {
    expect(passiveNode(tree, 100, { classId: 0, ascendId: 'Lich', allocated: [] })?.allocated).toBe(true);
    expect(passiveNode(tree, 100, { classId: 0, allocated: [] })?.allocated).toBe(false);
  });
});

describe('passiveNodes', () => {
  const tree = data();
  const visible = (allocated: number[]) =>
    passiveNodes(tree, { allocated })
      .filter((passive) => passive.visible)
      .map((passive) => passive.skill);

  it('gives every node, each as passiveNode does', () => {
    const allocation = { classId: 0, ascendId: 'Lich', allocated: [2, 4] };

    expect(passiveNodes(tree, allocation)).toEqual(Object.keys(tree.nodes).map((id) => passiveNode(tree, Number(id), allocation)));
    expect(passiveNodes(tree)).toHaveLength(8);
  });

  it('marks a class start, a hidden socket, a groupless and a locked node not visible', () => {
    expect(visible([])).toEqual([2, 3, 4, 100]);
    expect(visible([2])).toEqual([2, 3, 4, 7, 100]);
  });
});
