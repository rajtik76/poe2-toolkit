import { describe, expect, it } from 'vitest';
import {
  allocationOutcome,
  ascendancyOutcome,
  buildTreeGraph,
  pathToNode,
  pruneAllocation,
  reachable,
  removalSet,
  toggleAllocationInMode,
  weaponSetRemovalSet,
} from '../src/index.js';
import type { TreeData, TreeNode } from '../src/index.js';

function node(skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode {
  return {
    skill,
    group: 0,
    orbit: 0,
    orbitIndex: 0,
    x: 0,
    y: 0,
    connections: connections.map((id) => ({ id })),
    name: '',
    icon: '',
    stats: [],
    ...extra,
  };
}

function tree(nodes: TreeNode[]): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: Object.fromEntries(nodes.map((n) => [n.skill, n])),
    classes: [],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

const start = (connections: number[]): TreeNode => node(0, connections, { classesStart: ['Ranger'] });
const sorted = (ids: Iterable<number>): number[] => [...ids].sort((a, b) => a - b);

/** start(0) - 1 - 2 - 3 - 4 */
const line = (): TreeData => tree([start([1]), node(1, [0, 2]), node(2, [1, 3]), node(3, [2, 4]), node(4, [3])]);

describe('paths and reachability from roots the graph lacks', () => {
  const graph = buildTreeGraph(line());

  it('reaches nothing from a root that is not in the graph', () => {
    expect(reachable(graph, [999], new Set([1, 2]))).toEqual(new Set());
  });

  it('finds no path from a source that is not in the graph', () => {
    expect(pathToNode(graph, new Set([999]), 1)).toBeNull();
  });
});

describe('hidden jewel sockets', () => {
  // 0 - 1 - 2(hidden Sinister socket) - 3, and a plain noRadius node (4) beside it.
  const data = tree([
    start([1]),
    node(1, [0, 2]),
    node(2, [1, 3], { isJewelSocket: true, noRadius: true }),
    node(3, [2, 4]),
    node(4, [3], { noRadius: true }),
  ]);

  it('keeps them out of the graph, so no path crosses one', () => {
    const graph = buildTreeGraph(data);

    expect(graph.has(2)).toBe(false);
    expect(graph.has(4)).toBe(true);
    expect(pathToNode(graph, new Set([0]), 3)).toBeNull();
  });
});

describe('pruneAllocation: nodes that stay without a connection', () => {
  it('keeps a free-allocate node nothing connects to, and drops a stray normal one', () => {
    const data = tree([start([1]), node(1, [0]), node(4, []), node(7, [], { isFreeAllocate: true })]);
    const current = { allocated: [1, 4, 7], weaponSets: {} };

    expect(pruneAllocation(data, 0, current).allocated).toEqual([1, 7]);
  });

  it('keeps a quest reward and a choice of one, the pick with it, whatever a click does to the nodes', () => {
    const data: TreeData = {
      ...tree([start([1]), node(1, [0]), node(4, [])]),
      questRewards: [{ skill: 70, name: 'Clan Relics', stats: [] }, { skill: 71, name: 'Kabala Clan Relic', stats: [], choiceOf: 70 }],
    };
    const current = { allocated: [4, 70, 71], weaponSets: {}, variantChoices: { 70: 71 } };

    expect(pruneAllocation(data, 0, current)).toEqual({ allocated: [70, 71], weaponSets: {}, variantChoices: { 70: 71 } });
    expect(toggleAllocationInMode(data, 0, { ...current, allocated: [70] }, 1, 0).allocated).toEqual([70, 1]);
  });

  it('drops an allocated conditional node that has no neighbours at all', () => {
    const data = tree([start([1]), node(1, [0]), node(10, [], { conditional: true, unlockNodes: [50] }), node(50, [])]);
    const current = { allocated: [1, 10], weaponSets: {} };

    expect(pruneAllocation(data, 0, current).allocated).toEqual([1]);
  });
});

describe('allocationOutcome: promoting a weapon-set branch', () => {
  it('turns the set nodes a basic path roots on into basic ones', () => {
    // 0 - 1 - 2 - 3 with the first two nodes in set 1: clicking 3 in basic mode roots on 2 and promotes 1 and 2.
    const current = { allocated: [1, 2], weaponSets: { 1: 1 as const, 2: 1 as const } };

    expect(allocationOutcome(line(), 0, current, 3, 0)).toEqual({ add: [3], remove: [], promote: [1, 2] });
  });

  it('promotes just the root when a locked node cuts its branch from the basic tree', () => {
    // 0 - 10(conditional, locked: its unlock node 50 is not allocated) - 11(set 1) - 12.
    const data = tree([
      start([10]),
      node(10, [0, 11], { conditional: true, unlockNodes: [50] }),
      node(11, [10, 12]),
      node(12, [11]),
      node(50, []),
    ]);
    const current = { allocated: [10, 11], weaponSets: { 11: 1 as const } };

    expect(allocationOutcome(data, 0, current, 12, 0)).toEqual({ add: [12], remove: [], promote: [11] });
  });
});

describe('ascendancy allocation: a panel that cannot be pathed', () => {
  const lich = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Lich', ...extra });

  it('changes nothing when the ascendancy has no start node', () => {
    const data = tree([start([1]), node(1, [0]), lich(101, [102]), lich(102, [101])]);
    const current = { allocated: [1], weaponSets: {} };

    expect(ascendancyOutcome(data, 'Lich', current, 101, 0)).toBeNull();
  });

  it('changes nothing for a node the start does not reach', () => {
    const data = tree([start([1]), node(1, [0]), lich(100, [101], { isAscendancyStart: true }), lich(101, [100]), lich(104, [])]);
    const current = { allocated: [1], weaponSets: {} };

    expect(ascendancyOutcome(data, 'Lich', current, 104, 0)).toBeNull();
  });
});

describe('ascendancyOutcome', () => {
  const lich = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Lich', ...extra });
  const data = tree([
    start([1]),
    node(1, [0]),
    lich(100, [101], { isAscendancyStart: true }),
    lich(101, [100, 102]),
    lich(102, [101, 103]),
    lich(103, [102]),
    node(200, [], { ascendancyName: 'Infernalist' }),
  ]);

  it('lists the path an ascendancy click allocates', () => {
    const current = { allocated: [1], weaponSets: {} };

    expect(ascendancyOutcome(data, 'Lich', current, 102, 0)).toEqual({ add: [101, 102], remove: [], promote: [] });
  });

  it('lists what a click on an allocated ascendancy node removes, the nodes beyond it included', () => {
    const current = { allocated: [1, 101, 102, 103], weaponSets: {} };
    const outcome = ascendancyOutcome(data, 'Lich', current, 102, 0, buildTreeGraph(data, 0, new Set(current.allocated)));

    expect(outcome).toEqual({ add: [], remove: [102, 103], promote: [] });
  });

  it('is null for the ascendancy start and for a node of another ascendancy', () => {
    const current = { allocated: [1, 101], weaponSets: {} };

    expect(ascendancyOutcome(data, 'Lich', current, 100, 0)).toBeNull();
    expect(ascendancyOutcome(data, 'Lich', current, 200, 0)).toBeNull();
  });
});

describe('removal sets for a click that removes nothing', () => {
  const data = tree([start([1]), node(1, [0, 2]), node(2, [1, 3]), node(3, [2]), node(100, [], { ascendancyName: 'Lich', isAscendancyStart: true })]);
  const graph = buildTreeGraph(data, 0);
  const allocated = new Set([1, 2, 100]);

  it('is empty for a node that is not allocated, the class start or an ascendancy node', () => {
    expect(removalSet(graph, 0, allocated, 3, data)).toEqual(new Set());
    expect(removalSet(graph, 0, new Set([0, 1]), 0, data)).toEqual(new Set());
    expect(removalSet(graph, 0, allocated, 100, data)).toEqual(new Set());
    expect(weaponSetRemovalSet(graph, 0, allocated, {}, 3, data)).toEqual(new Set());
  });

  it('still lists the node and what hangs on it for an allocated one', () => {
    expect(sorted(removalSet(graph, 0, allocated, 1, data))).toEqual([1, 2]);
  });
});
