import { describe, expect, it } from 'vitest';

import { jewelSocketProblem } from '../src/index.js';
import type { TreeData, TreeNode } from '../src/index.js';
import { tree, treeDataAvailable } from './treeData.js';

const node = (skill: number, extra: Partial<TreeNode>): TreeNode => ({ skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats: [], ...extra });

const DATA = {
  nodes: {
    1: node(1, { isJewelSocket: true }),
    2: node(2, { isJewelSocket: true, noRadius: true }),
    3: node(3, { isNotable: true, containJewelSocket: true, statIds: ['phylactery_jewel_socket_effect_+%', 'phylactery_can_only_contain_non_unique_jewel'] }),
    4: node(4, { isNotable: true }),
    5: node(5, { isNotable: true, containJewelSocket: true }),
  },
} as unknown as TreeData;

const JEWELS = [['RARE', 'Metadata/Items/Jewels/JewelStr'], ['MAGIC', 'Metadata/Items/Jewels/JewelDiamond'], ['RARE', 'Metadata/Items/Jewels/JewelRadiusStr'], ['UNIQUE', 'Metadata/Items/Jewels/JewelDiamond'], ['UNIQUE', 'Metadata/Items/Jewels/JewelTimeless'], ['RELIC', 'Metadata/Items/Jewels/JewelStr']] as const;
const problems = (data: TreeData, skill: number) => JEWELS.map(([rarity, base]) => jewelSocketProblem(data, skill, { rarity, base }));

describe('jewelSocketProblem', () => {
  it('lets any jewel in a plain socket, none in what is no socket', () => {
    expect(problems(DATA, 1)).toEqual([null, null, null, null, null, null]);
    expect([4, 99].map((skill) => jewelSocketProblem(DATA, skill, { rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelStr' }))).toEqual(['no-socket', 'no-socket']);
  });

  it('lets no unique in a Sinister socket', () => {
    expect(problems(DATA, 2)).toEqual([null, null, null, 'unique', 'unique', 'unique']);
  });

  it('lets a Basic Jewel that is no unique in the Phylactery, which its stat tells', () => {
    expect(problems(DATA, 3)).toEqual([null, null, 'not-basic', 'unique', 'unique', 'unique']);
    expect(problems(DATA, 5)).toEqual([null, null, null, null, null, null]);
  });

  it.skipIf(!treeDataAvailable())("finds the kinds of sockets in the game's tree", () => {
    const { data } = tree();
    const sockets = Object.values(data.nodes).filter((candidate) => candidate.isJewelSocket || candidate.containJewelSocket);
    const taking = (rarity: string, base: string) => sockets.filter(({ skill }) => jewelSocketProblem(data, skill, { rarity, base }) === null).length;

    expect(sockets.length).toBeGreaterThan(50);
    expect(taking('RARE', 'Metadata/Items/Jewels/JewelStr')).toBe(sockets.length);
    // Not in the Sinister ones.
    expect(taking('UNIQUE', 'Metadata/Items/Jewels/JewelDiamond')).toBeLessThan(sockets.length);
  });
});
