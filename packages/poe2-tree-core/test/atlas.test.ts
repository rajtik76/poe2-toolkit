import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize';
import type { GggTreeJson } from '../src/ggg/normalize';
import {
  atlasOutcome, atlasPoints, chooseAtlasOption, passiveNode, pruneAtlasAllocation, searchNodes, shownNode, toggleAtlasNode, treeStats,
} from '../src/index';
import type { AtlasTree, TreeData } from '../src/index';

const art: AtlasTree['art'] = { root: 'Root', background: 'BG', backgroundSize: 1, backgroundOffset: { x: 0, y: 0 }, counterOffset: { x: 0, y: 0 } };

/**
 * The general tree: root 1 - 2 - 3 (a choice of 30 and 31) - 4 (free), and 2 - 5. Breach: root 10 - 11 - 12, with a
 * requirement on 12.
 */
const tree = normalizeGggTree({
  classes: [],
  groups: { 0: { x: 0, y: 0 } },
  nodes: {
    1: { skill: 1, group: 0, out: [2], atlasTree: 'Atlas' },
    2: { skill: 2, group: 0, out: [3, 5], name: 'Pack Size', stats: ['5% increased Pack Size'], statIds: ['pack'], statValues: [5], atlasTree: 'Atlas' },
    3: { skill: 3, group: 0, out: [4], name: 'Creed', stats: ['One of two'], isKeystone: true, isMultipleChoiceVariant: true, variantEffects: [{ effect: 30 }, { effect: 31 }], atlasTree: 'Atlas' },
    4: { skill: 4, group: 0, name: 'Origins', isFreeAllocate: true, atlasTree: 'Atlas' },
    5: { skill: 5, group: 0, name: 'Rarity', atlasTree: 'Atlas' },
    10: { skill: 10, group: 0, out: [11], atlasTree: 'Breach' },
    11: { skill: 11, group: 0, out: [12], name: 'Hives', atlasTree: 'Breach' },
    12: { skill: 12, group: 0, name: 'Swarm', atlasTree: 'Breach', requirement: 'Requires defeating Vruun' },
  },
  skillOverrides: { 30: { skill: 30, name: 'Creed: Arm', stats: ['Strength'] }, 31: { skill: 31, name: 'Creed: Hand', stats: ['Dexterity'] } },
  atlasTrees: [{ id: 'Atlas', root: 1, maxPoints: 3, art }, { id: 'Breach', root: 10, maxPoints: 2, art }],
  min_x: 0, min_y: 0, max_x: 0, max_y: 0,
} satisfies GggTreeJson, 'Atlas');

const sorted = (ids: readonly number[]): number[] => [...ids].sort((a, b) => a - b);
const usedOf = (data: TreeData, allocated: number[]): [string, number, number][] => atlasPoints(data, { allocated }).map(({ id, used, max }) => [id, used, max]);

describe('the Atlas tree', () => {
  it('keeps the trees, the tree of a node and its requirement through the normaliser', () => {
    expect(tree.atlasTrees!.map(({ id }) => id)).toEqual(['Atlas', 'Breach']);
    expect(tree.nodes[12]).toMatchObject({ atlasTree: 'Breach', requirement: 'Requires defeating Vruun' });
  });

  it('allocates the path from the root of the node\'s tree, and leaves the other trees alone', () => {
    const general = toggleAtlasNode(tree, { allocated: [] }, 3);
    const both = toggleAtlasNode(tree, general, 12);

    expect(general.allocated).toEqual([2, 3]);
    expect(both.allocated).toEqual([2, 3, 11, 12]);
  });

  it('removes a node with what it held, in its tree alone', () => {
    const next = toggleAtlasNode(tree, { allocated: [2, 3, 5, 11, 12], variantChoices: { 3: 31 } }, 2);

    expect(next).toEqual({ allocated: [11, 12], variantChoices: {} });
  });

  it('changes nothing on a root, an unknown node and a tree that is not the Atlas\'', () => {
    const allocation = { allocated: [2], variantChoices: {} };

    expect(toggleAtlasNode(tree, allocation, 1)).toEqual(allocation);
    expect(toggleAtlasNode(tree, allocation, 999)).toBe(allocation);
    expect([atlasOutcome(tree, allocation, 1), atlasOutcome(tree, { allocated: [1] }, 1), atlasOutcome(tree, allocation, 999)]).toEqual([null, null, null]);

    const character = { ...tree };
    delete character.atlasTrees;

    expect([toggleAtlasNode(character, allocation, 2), atlasPoints(character, allocation), pruneAtlasAllocation(character, allocation).allocated]).toEqual([allocation, [], []]);
  });

  it('counts the points of each tree without the root and the free nodes', () => {
    expect(usedOf(tree, [1, 2, 3, 4, 10, 11])).toEqual([['Atlas', 2, 3], ['Breach', 1, 2]]);
  });

  it('previews exactly what a click does', () => {
    for (const allocated of [[], [2], [2, 3, 5, 11], [2, 3, 4, 5, 11, 12]]) {
      for (const target of [2, 3, 4, 5, 11, 12]) {
        const outcome = atlasOutcome(tree, { allocated }, target)!;
        const next = toggleAtlasNode(tree, { allocated }, target).allocated;

        expect(sorted([...allocated.filter((id) => !outcome.remove.includes(id)), ...outcome.add])).toEqual(sorted(next));
      }
    }
  });

  it('removes a free node with the path to it, so its neighbours can be allocated again', () => {
    const allocated = [2, 3, 4];

    expect(atlasOutcome(tree, { allocated }, 3)!.remove).toEqual([3, 4]);
    expect(toggleAtlasNode(tree, { allocated }, 2).allocated).toEqual([]);
    expect(pruneAtlasAllocation(tree, { allocated: [4] }).allocated).toEqual([]);

    // One left over from an older allocation is no start of a path either.
    expect(atlasOutcome(tree, { allocated: [4] }, 3)!.add).toEqual([2, 3]);
    expect(sorted(toggleAtlasNode(tree, { allocated: [4] }, 3).allocated)).toEqual([2, 3]);
  });

  it('finds a node by its own text and by every option, allocated or not', () => {
    const find = (text: string, allocated: number[]): number[] =>
      [...searchNodes(tree, (shown) => shown.includes(text), { allocated, variantChoices: { 3: 31 } })];

    for (const allocated of [[], [2, 3]]) {
      expect([find('One of two', allocated), find('Strength', allocated), find('Creed: Hand', allocated)]).toEqual([[3], [3], [3]]);
    }
  });

  it('picks an option of an allocated node, the first one without a pick', () => {
    const allocation = { allocated: [2, 3, 11] };
    const picked = chooseAtlasOption(tree, allocation, 3, 31);

    expect(shownNode(tree, 3, allocation)!.stats).toEqual(['Strength']);
    expect(picked).toEqual({ allocated: [11, 2, 3], variantChoices: { 3: 31 } });
    expect(shownNode(tree, 3, picked)!.stats).toEqual(['Dexterity']);
    expect(chooseAtlasOption(tree, { allocated: [2] }, 3, 31).variantChoices).toEqual({});
    expect(chooseAtlasOption(tree, picked, 3, 99)).toEqual(picked);
  });

  it('prunes what no longer hangs on a root, in every tree', () => {
    expect(pruneAtlasAllocation(tree, { allocated: [3, 11, 12, 999], variantChoices: { 3: 31 } })).toEqual({ allocated: [11, 12], variantChoices: {} });
  });

  it('is read by the rest of the package as the character\'s tree: roots count as allocated', () => {
    expect([1, 2, 10].map((id) => passiveNode(tree, id)!.allocated)).toEqual([true, false, true]);
    expect([...searchNodes(tree, (text) => text.includes('Pack'))]).toEqual([2]);
    expect(treeStats(tree, { allocated: [2] })).toEqual([{ stat: 'pack', value: 5, source: { kind: 'passive', skill: 2, name: 'Pack Size' } }]);
  });
});
