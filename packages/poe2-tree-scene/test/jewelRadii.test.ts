import type { BuildAllocation, JewelInfo, JewelRadii, TreeData, TreeNode } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import { buildScene } from '../src/index.js';

const ART = { circles: ['C1', 'C2'], inverse: ['I1', 'I2'] } satisfies JewelRadii['art'][string];

const RADII: JewelRadii = {
  sizes: [{ id: 'Small', name: 'Small', radius: 840, ringInner: 672, ringOuter: 924 }],
  bases: { 'Metadata/Items/Jewels/JewelRadiusStr': 'Small' },
  art: { Default: ART },
};

function node(skill: number, x: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x, y: 0, connections: [], name: `Node ${skill}`, icon: '', stats: [], ...extra };
}

/** Socket 1 at the origin with nodes to its right, a keystone far off with one node beside it. */
const data: TreeData = {
  version: '1_0',
  constants: { centreInnerRadius: 130 },
  groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
  nodes: Object.fromEntries(
    [
      node(1, 0, { isJewelSocket: true }),
      node(2, 500),
      node(3, 840),
      node(4, 840.1),
      node(5, 100, { isMastery: true }),
      node(6, 200, { ascendancyName: 'Lich' }),
      node(7, 300, { conditional: true }),
      node(8, 5000, { isKeystone: true, name: 'Conduit' }),
      node(9, 5100),
      node(10, 700, { isJewelSocket: true }),
    ].map((entry) => [entry.skill, entry]),
  ),
  classes: [],
  jewelSlots: [1, 10],
  jewelRadii: RADII,
  bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
};

const jewel = (over: Partial<JewelInfo> = {}): JewelInfo => ({ name: 'Test', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelRadiusStr', mods: [], ...over });

const radiiOf = (allocation: BuildAllocation) => buildScene(data, { allocation }).jewelRadii;

describe('buildScene, jewel circles', () => {
  it('places the circle on the socket, with the shown nodes up to its edge', () => {
    expect(radiiOf({ allocated: [1], jewels: { 1: jewel() } })).toEqual([{ skill: 1, x: 0, y: 0, radius: 840, nodes: [2, 3, 10], art: ART }]);
  });

  it('gives a ring its inner edge and leaves out the nodes within it', () => {
    const ring = jewel({ base: 'Metadata/Items/Jewels/JewelDiamond', mods: ['Only affects Passives in Small Ring'] });

    expect(radiiOf({ allocated: [1], jewels: { 1: ring } })).toEqual([
      { skill: 1, x: 0, y: 0, radius: 924, innerRadius: 672, nodes: [3, 4, 10], art: ART },
    ]);
  });

  it('places a circle around the keystone the jewel names, which is not among its nodes', () => {
    const fromNothing = jewel({ base: 'Metadata/Items/Jewels/JewelDiamond', radius: 'Small', mods: ['Passives in Radius of Conduit can be Allocated\nwithout being connected to your tree'] });

    expect(radiiOf({ allocated: [1], jewels: { 1: fromNothing } })).toMatchObject([{ skill: 1, x: 5000, nodes: [9] }]);
  });

  it('draws none for a jewel without a radius, in a socket not allocated, and in an empty one', () => {
    expect(radiiOf({ allocated: [1], jewels: { 1: jewel({ base: 'Metadata/Items/Jewels/JewelStr' }) } })).toEqual([]);
    expect(radiiOf({ allocated: [], jewels: { 1: jewel() } })).toEqual([]);
    expect(radiiOf({ allocated: [1] })).toEqual([]);
  });
});
