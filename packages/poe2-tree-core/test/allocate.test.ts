import { describe, expect, it } from 'vitest';
import {
  allocationPath,
  ascendancyStartNode,
  buildAscendancyGraph,
  buildTreeGraph,
  pathToNode,
  reachable,
  toggleAllocation,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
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

/** A small line graph: start(0) - 1 - 2 - 3 - 4, plus a mastery (9) hanging off 2 (not walkable) and a branch 2 - 5. */
function lineData(): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      0: node(0, [1], { classesStart: ['Ranger'] }),
      1: node(1, [0, 2]),
      2: node(2, [1, 3, 5, 9]),
      3: node(3, [2, 4]),
      4: node(4, [3]),
      5: node(5, [2]),
      9: node(9, [2], { isMastery: true }),
    },
    classes: [],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

describe('buildTreeGraph', () => {
  it('links walkable nodes both ways and skips masteries', () => {
    const graph = buildTreeGraph(lineData());
    expect([...(graph.get(2) ?? [])].sort()).toEqual([1, 3, 5]); // 9 (mastery) excluded
    expect(graph.has(9)).toBe(false);
    expect(graph.get(0)?.has(1)).toBe(true); // class-start edge kept
  });

  it('excludes the synthetic centre node so class starts are not bridged', () => {
    // GGG's centre `root` (no numeric skill -> NaN) wires every class start to the hub.
    const centre = node(NaN, [0, 10]);
    const bridged: TreeData = {
      ...lineData(),
      nodes: {
        0: node(0, [1], { classesStart: ['Ranger'] }),
        1: node(1, [0]),
        10: node(10, [11], { classesStart: ['Witch'] }),
        11: node(11, [10]),
      },
    };
    // GGG keys the centre by the string id "root"; the typed map is numeric.
    (bridged.nodes as Record<string, TreeNode>).root = centre;
    const graph = buildTreeGraph(bridged);

    expect(graph.has(NaN)).toBe(false);
    expect(graph.get(0)?.has(NaN)).toBe(false);
    // No walkable bridge survives: the Witch sector is unreachable from Ranger's
    // start, so a path can't cross the centre to the nearest rim.
    expect(pathToNode(graph, new Set([0]), 11)).toBeNull();
  });

  it('drops other class start nodes when scoped to the active class', () => {
    // Ranger start(0) - 1 - g1(2) ; Witch start(10) flanked by gateways g1(2) and g2(3), reachable from each other only through the Witch start.
    const shared: TreeData = {
      ...lineData(),
      nodes: {
        0: node(0, [1], { classesStart: ['Ranger'] }),
        1: node(1, [0, 2]),
        2: node(2, [1, 10]), // g1
        3: node(3, [10]), // g2
        10: node(10, [2, 3], { classesStart: ['Witch'] }), // foreign start bridges g1<->g2
      },
    };

    // Class-agnostic graph keeps the foreign start (backwards compatible).
    const raw = buildTreeGraph(shared);
    expect(raw.has(10)).toBe(true);
    expect(pathToNode(raw, new Set([0]), 3)).toEqual([1, 2, 10, 3]); // bridges through Witch start

    // Scoped to Ranger (start 0): Witch's start is dropped, so g2 is unreachable -
    // g1 and g2 are no longer bridged through the foreign start.
    const scoped = buildTreeGraph(shared, 0);
    expect(scoped.has(10)).toBe(false);
    expect(scoped.get(2)?.has(10)).toBe(false);
    expect(pathToNode(scoped, new Set([0]), 3)).toBeNull();
    // toggleAllocation defaults to the scoped graph, so clicking g2 does nothing.
    expect(toggleAllocation(shared, 0, new Set([1, 2]), 3).sort()).toEqual([1, 2]);
  });
});

describe('pathToNode', () => {
  it('returns the nodes to add, excluding sources, including target', () => {
    const graph = buildTreeGraph(lineData());
    expect(pathToNode(graph, new Set([0]), 4)).toEqual([1, 2, 3, 4]);
  });

  it('roots at the nearest source (existing allocation)', () => {
    const graph = buildTreeGraph(lineData());
    expect(pathToNode(graph, new Set([0, 1, 2]), 4)).toEqual([3, 4]);
  });

  it('returns [] when the target is already a source', () => {
    const graph = buildTreeGraph(lineData());
    expect(pathToNode(graph, new Set([0, 1]), 1)).toEqual([]);
  });
});

describe('toggleAllocation', () => {
  const data = lineData();

  it('allocates the shortest path from the start', () => {
    expect(toggleAllocation(data, 0, new Set(), 3).sort()).toEqual([1, 2, 3]);
  });

  it('removes the clicked node and everything beyond it', () => {
    // start(0)-1-2-3-4 line; clicking 2 removes 2 and the part further out (3,4),
    // keeping 1 - a click deletes the node and its dependents (PoB semantics).
    const result = toggleAllocation(data, 0, new Set([1, 2, 3, 4]), 2);
    expect(result.sort()).toEqual([1]);
  });

  it('removes a tip node itself (nothing lies beyond it)', () => {
    const result = toggleAllocation(data, 0, new Set([1, 2, 3, 4]), 4);
    expect(result.sort()).toEqual([1, 2, 3]);
  });

  it('removing a leaf keeps its sibling branch', () => {
    // 2 branches to leaves 3 and 5; clicking the leaf 3 removes only 3.
    const result = toggleAllocation(data, 0, new Set([1, 2, 3, 5]), 3);
    expect(result.sort()).toEqual([1, 2, 5]);
  });

  it('clicking a junction removes it and every branch beyond it', () => {
    // clicking 2 (branches to 3 and 5) removes 2, 3 and 5, keeping just 1.
    const result = toggleAllocation(data, 0, new Set([1, 2, 3, 5]), 2);
    expect(result.sort()).toEqual([1]);
  });

  it('reachable keeps only what is still connected to the start', () => {
    const graph = buildTreeGraph(lineData());
    expect([...reachable(graph, [0], new Set([1, 3, 4]))].sort()).toEqual([1]);
  });
});

describe('toggleAllocationInMode', () => {
  // start(0)-1-2-3-4 line, branch 2-5, plus a keystone tip 6 off 3.
  const data: TreeData = {
    ...lineData(),
    nodes: {
      0: node(0, [1], { classesStart: ['Ranger'] }),
      1: node(1, [0, 2]),
      2: node(2, [1, 3, 5, 9]),
      3: node(3, [2, 4, 6]),
      4: node(4, [3]),
      5: node(5, [2]),
      6: node(6, [3], { isKeystone: true }),
      9: node(9, [2], { isMastery: true }),
    },
  };
  const graph = buildTreeGraph(data);
  const blank = { allocated: [], weaponSets: {} };

  it('allocates a basic path with no weapon-set tags', () => {
    const next = toggleAllocationInMode(data, 0, blank, 3, 0, graph);
    expect(next.allocated.sort()).toEqual([1, 2, 3]);
    expect(next.weaponSets).toEqual({});
  });

  it('tags a weapon-set branch that sprouts from the basic tree', () => {
    const basic = { allocated: [1, 2], weaponSets: {} };
    const next = toggleAllocationInMode(data, 0, basic, 4, 1, graph);
    expect(next.allocated.sort()).toEqual([1, 2, 3, 4]);
    expect(next.weaponSets).toEqual({ 3: 1, 4: 1 }); // the new nodes are set I
  });

  it('cannot path a weapon set through the other set’s nodes', () => {
    // 3 is allocated to set II; allocating 4 (only reachable past 3) in set I is
    // blocked, so the allocation is unchanged.
    const setTwo = { allocated: [1, 2, 3], weaponSets: { 3: 2 as const } };
    const next = toggleAllocationInMode(data, 0, setTwo, 4, 1, graph);
    expect(next).toBe(setTwo);
  });

  it('tags a set III branch and keeps it through a later basic click', () => {
    const basic = { allocated: [1, 2], weaponSets: {} };
    const setThree = toggleAllocationInMode(data, 0, basic, 4, 3, graph);
    expect(setThree.weaponSets).toEqual({ 3: 3, 4: 3 });

    const next = toggleAllocationInMode(data, 0, setThree, 5, 0, graph);
    expect(next.allocated.sort()).toEqual([1, 2, 3, 4, 5]);
    expect(next.weaponSets).toEqual({ 3: 3, 4: 3 });
  });

  it('cannot path set II through set III nodes', () => {
    const setThree = { allocated: [1, 2, 3], weaponSets: { 3: 3 as const } };
    expect(toggleAllocationInMode(data, 0, setThree, 4, 2, graph)).toBe(setThree);
  });

  it('removes the clicked node and the weapon-set branch that depended on it', () => {
    // basic 1,2; set I branch 3,4 hangs off 2. Clicking 2 removes 2 and the
    // branch it carried (Path of Building semantics: a node depends on itself).
    const mixed = { allocated: [1, 2, 3, 4], weaponSets: { 3: 1 as const, 4: 1 as const } };
    const next = toggleAllocationInMode(data, 0, mixed, 2, 0, graph);
    expect(next.allocated.sort()).toEqual([1]); // 2 + its branch 3,4 all gone
    expect(next.weaponSets).toEqual({});
  });

  it('removes a clicked junction and every branch beyond it, keeping the trunk', () => {
    // 0-1-2 trunk; 2 is a junction to leaf 5 and to the 3-4 chain. Clicking 2
    // removes 2, 3, 4 and 5 - its whole dependent subtree - but keeps 1.
    const all = { allocated: [1, 2, 3, 4, 5], weaponSets: {} };
    const next = toggleAllocationInMode(data, 0, all, 2, 0, graph);
    expect(next.allocated.sort()).toEqual([1]);
  });

  it('removes only the clicked tip', () => {
    const all = { allocated: [1, 2, 3, 4], weaponSets: {} };
    const next = toggleAllocationInMode(data, 0, all, 4, 0, graph);
    expect(next.allocated.sort()).toEqual([1, 2, 3]); // only 4 (the tip) goes
  });

  it('allocates a keystone only in basic mode, as PoB since its #2624', () => {
    // 6 is a keystone: shared by every set, so a set click leaves it be.
    const basic = { allocated: [1, 2, 3], weaponSets: {} };
    expect(toggleAllocationInMode(data, 0, basic, 6, 1, graph)).toBe(basic);

    const next = toggleAllocationInMode(data, 0, basic, 6, 0, graph);
    expect(next.allocated.sort()).toEqual([1, 2, 3, 6]);
    expect(next.weaponSets).toEqual({});
  });

  describe('a forced-basic node on a weapon-set path', () => {
    // start(0)-1-2(socket)-3, plus a basic tip 4 off the start.
    const socketData: TreeData = {
      ...lineData(),
      nodes: {
        0: node(0, [1, 4], { classesStart: ['Ranger'] }),
        1: node(1, [0, 2]),
        2: node(2, [1, 3], { isJewelSocket: true }),
        3: node(3, [2]),
        4: node(4, [0]),
      },
    };
    const socketGraph = buildTreeGraph(socketData);
    const setOne = { allocated: [1], weaponSets: { 1: 1 as const } };

    // PoB's isUnallocGlobalNode: a set path never steps on an unallocated socket.
    it('never paths a set through an unallocated socket', () => {
      expect(toggleAllocationInMode(socketData, 0, blank, 3, 1, socketGraph)).toEqual(blank);
      expect(allocationPath(socketData, 0, blank, 3, 1, socketGraph)).toBeNull();
    });

    it('takes a set path around the socket when there is one', () => {
      const detour: TreeData = {
        ...socketData,
        nodes: { ...socketData.nodes, 3: node(3, [2, 5]), 4: node(4, [0, 5]), 5: node(5, [4, 3]) },
      };
      const next = toggleAllocationInMode(detour, 0, blank, 3, 1, buildTreeGraph(detour));
      expect(next).toEqual({ allocated: [4, 5, 3], weaponSets: { 3: 1, 4: 1, 5: 1 } });
    });

    it('leaves a socket clicked in set mode next to the set branch unallocated', () => {
      expect(toggleAllocationInMode(socketData, 0, setOne, 2, 1, socketGraph)).toEqual(setOne);
      expect(allocationPath(socketData, 0, setOne, 2, 1, socketGraph)).toBeNull();
    });

    it('promotes the set branch to basic when the socket is clicked in basic mode', () => {
      expect(toggleAllocationInMode(socketData, 0, setOne, 2, 0, socketGraph)).toEqual({ allocated: [1, 2], weaponSets: {} });
      expect(toggleAllocationInMode(socketData, 0, setOne, 3, 0, socketGraph)).toEqual({ allocated: [1, 2, 3], weaponSets: {} });
    });

    it('drops a plain basic node that only a set branch still reaches', () => {
      // 0-1-2-3 basic and 0-4-5-3 in set I: without 2, the basic node 3 would hold in set I only.
      const loop: TreeData = {
        ...lineData(),
        nodes: {
          0: node(0, [1, 4], { classesStart: ['Ranger'] }),
          1: node(1, [0, 2]),
          2: node(2, [1, 3]),
          3: node(3, [2, 5]),
          4: node(4, [0, 5]),
          5: node(5, [4, 3]),
        },
      };
      const current = { allocated: [1, 2, 3, 4, 5], weaponSets: { 4: 1 as const, 5: 1 as const } };
      const next = toggleAllocationInMode(loop, 0, current, 2, 0, buildTreeGraph(loop));
      expect(next).toEqual({ allocated: [1, 4, 5], weaponSets: { 4: 1, 5: 1 } });
    });

  });
});

/** Main line 0(start)-1, plus a Lich ascendancy chain: 100(start)-101-102-103, with a foreign ascendancy node (200) to confirm the boundary holds. */
function ascData(): TreeData {
  const asc = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Lich', ...extra });

  return {
    ...lineData(),
    nodes: {
      0: node(0, [1], { classesStart: ['Witch'] }),
      1: node(1, [0]),
      100: asc(100, [101], { isAscendancyStart: true }),
      101: asc(101, [100, 102]),
      102: asc(102, [101, 103]),
      103: asc(103, [102]),
      200: node(200, [], { ascendancyName: 'Infernalist' }),
    },
  };
}

describe('ascendancy allocation', () => {
  it('finds the ascendancy start node and graphs only that ascendancy', () => {
    const data = ascData();
    expect(ascendancyStartNode(data, 'Lich')).toBe(100);
    const graph = buildAscendancyGraph(data, 'Lich');
    expect([...graph.keys()].sort((a, b) => a - b)).toEqual([100, 101, 102, 103]);
    expect(graph.has(200)).toBe(false); // a different ascendancy
  });

  it('allocates the path within the ascendancy, leaving the main tree intact', () => {
    const data = ascData();
    const next = toggleAscendancyAllocation(data, 'Lich', { allocated: [1], weaponSets: {} }, 102, 0);
    expect(next.allocated.sort((a, b) => a - b)).toEqual([1, 101, 102]);
  });

  it('removes the clicked ascendancy node and beyond, keeping the main allocation', () => {
    const data = ascData();
    const next = toggleAscendancyAllocation(data, 'Lich', { allocated: [1, 101, 102, 103], weaponSets: {} }, 102, 0);
    expect(next.allocated.sort((a, b) => a - b)).toEqual([1, 101]); // 102 + 103 dropped, main 1 kept
  });

  it('keeps the main tree weapon-set tags it carries through', () => {
    const data = ascData();
    const next = toggleAscendancyAllocation(data, 'Lich', { allocated: [1], weaponSets: { 1: 2 } }, 101, 0);
    expect(next).toEqual({ allocated: [1, 101], weaponSets: { 1: 2 } });
  });
});
