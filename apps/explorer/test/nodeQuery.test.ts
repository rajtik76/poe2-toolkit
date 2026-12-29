import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import { buildScene } from '@poe2-toolkit/tree-scene';
import { describe, expect, it } from 'vitest';
import { findNodes, listNodes, nodeKinds, sceneParts } from '../src/tree/nodeQuery';
import { QUEST_REWARDS, rawTree } from './fixture';

const data = normalizeGggTree(rawTree(), 'test');
const ranger: BuildAllocation = { classId: 0, allocated: [] };
const pathfinder: BuildAllocation = { classId: 0, ascendId: 'Pathfinder', allocated: [] };

describe('findNodes', () => {
  it('returns every node the scene draws for an empty query', () => {
    expect([...findNodes(data, ranger, '  ')].sort((a, b) => a - b)).toEqual([200, 300, 400]);
  });

  it('matches the shown name or a stat line, case-insensitively', () => {
    expect([...findNodes(data, ranger, 'LIFE')]).toEqual([300]);
    expect([...findNodes(data, ranger, 'movement')]).toEqual([200]);
  });

  it('counts the active disc only', () => {
    expect([...findNodes(data, pathfinder, 'movement')].sort((a, b) => a - b)).toEqual([17, 200]);
  });

  it('matches an exact skill id, but only of a node on screen', () => {
    expect([...findNodes(data, ranger, '400')]).toEqual([400]);
    expect([...findNodes(data, ranger, '17')]).toEqual([]);
    expect([...findNodes(data, ranger, '999')]).toEqual([]);
  });
});

describe('the quest rewards among the parts', () => {
  const quests = normalizeGggTree({ ...rawTree(), questRewards: QUEST_REWARDS }, 'test');

  it('finds them as nodes: by name, a line, a choice\'s line or the id', () => {
    expect([...findNodes(quests, ranger, '')]).toEqual([200, 300, 400, 34570, 52660]);
    expect([...findNodes(quests, ranger, 'winter')]).toEqual([34570]);
    expect([...findNodes(quests, ranger, 'stun')]).toEqual([52660]);
    expect([...findNodes(quests, ranger, '52660')]).toEqual([52660]);
  });

  it('lists them as a kind of their own', () => {
    const parts = sceneParts(buildScene(quests, { allocation: ranger }));

    expect(listNodes(findNodes(quests, ranger, ''), parts, new Set(['questReward']))).toEqual([
      { skill: 34570, kind: 'questReward' },
      { skill: 52660, kind: 'questReward' },
    ]);
  });
});

describe('listNodes and nodeKinds', () => {
  const scene = buildScene(data, { allocation: ranger });
  const placed = sceneParts(scene);

  it('sorts by id and keeps the picked kinds', () => {
    const hits = new Set([400, 200, 300]);

    expect(listNodes(hits, placed, new Set()).map((node) => node.skill)).toEqual([200, 300, 400]);
    expect(listNodes(hits, placed, new Set(['keystone', 'notable'])).map((node) => node.skill)).toEqual([200, 400]);
  });

  it('drops a hit the scene has no node for', () => {
    expect(listNodes(new Set([50459, 300]), placed, new Set())).toHaveLength(1);
  });

  it('lists each kind once, in order of appearance', () => {
    expect(nodeKinds(listNodes(new Set([200, 300, 400, 300]), placed, new Set()))).toEqual(['notable', 'normal', 'keystone']);
  });
});
