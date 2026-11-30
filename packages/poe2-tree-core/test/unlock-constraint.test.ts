/** Conditional nodes (GGG `unlockConstraint`, e.g. the Druid/Oracle "The Unseen Path" clusters) are hidden on the base tree and only appear once ALL their unlock nodes are allocated - matching PoB's checkUnlockConstraints. */

import { describe, expect, it } from 'vitest';
import {
  allocationOutcome,
  allocationPath,
  buildScene,
  buildTreeGraph,
  clearAscendancyAllocation,
  removalSet,
  toggleAllocation,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
  weaponSetRemovalSet,
} from '../src/index.js';
import type { BuildAllocation, TreeData, TreeNode } from '../src/index.js';

function node(partial: Partial<TreeNode> & { skill: number }): TreeNode {
  return {
    group: 0,
    orbit: 1,
    orbitIndex: 0,
    x: 0,
    y: -82,
    connections: [],
    name: '',
    icon: '',
    stats: [],
    ...partial,
  };
}

/** A two-node group: node 1 (the unlock node) and node 2 (a conditional node gated behind node 1), connected to each other. */
function data(): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [1], nodes: [1, 2] } },
    nodes: {
      1: node({ skill: 1, orbitIndex: 0, x: 0, y: -82, connections: [{ id: 2 }] }),
      2: node({ skill: 2, orbitIndex: 3, x: 82, y: 0, conditional: true, unlockNodes: [1], connections: [{ id: 1 }] }),
    },
    classes: [],
    jewelSlots: [],
    bounds: { minX: -100, minY: -100, maxX: 100, maxY: 100 },
  };
}

const sceneSkills = (allocation?: BuildAllocation): Set<number> =>
  new Set(buildScene(data(), allocation ? { allocation } : {}).nodes.map((n) => n.skill));

describe('buildScene gates conditional (unlock-constrained) nodes', () => {
  it('hides a conditional node on the base tree', () => {
    const skills = sceneSkills();
    expect(skills.has(1)).toBe(true); // the unlock node is normal, always shown
    expect(skills.has(2)).toBe(false); // the conditional node is hidden
  });

  it('reveals it once its unlock node is allocated', () => {
    expect(sceneSkills({ allocated: [1] }).has(2)).toBe(true);
  });

  it('requires ALL unlock nodes (not just one) to be allocated', () => {
    const gated: TreeData = data();
    (gated.nodes[2] as TreeNode).unlockNodes = [1, 99]; // 99 never allocated
    const skills = new Set(buildScene(gated, { allocation: { allocated: [1] } }).nodes.map((n) => n.skill));
    expect(skills.has(2)).toBe(false);
  });

  it('drops edges to a hidden conditional node, and draws them once revealed', () => {
    const hidden = buildScene(data(), {}).connections.filter((c) => c.from === 2 || c.to === 2);
    expect(hidden).toHaveLength(0);

    const shown = buildScene(data(), { allocation: { allocated: [1] } }).connections.filter((c) => c.from === 2 || c.to === 2);
    expect(shown.length).toBeGreaterThan(0);
  });
});

describe('allocating conditional (unlock-constrained) nodes', () => {
  /**
   * start(10)-1-6, with conditional 5 off 1 (unlocked by 6) and conditional 2-4 off 1 (unlocked by the Oracle node 3).
   * The Oracle panel is 30(start)-3.
   */
  function gated(): TreeData {
    const n = (skill: number, links: number[], extra: Partial<TreeNode> = {}): TreeNode =>
      node({ skill, connections: links.map((id) => ({ id })), ...extra });

    return {
      ...data(),
      nodes: {
        10: n(10, [1], { classesStart: ['Druid'] }),
        1: n(1, [10, 2, 5, 6]),
        6: n(6, [1]),
        5: n(5, [1], { conditional: true, unlockNodes: [6] }),
        2: n(2, [1, 4], { conditional: true, unlockNodes: [3] }),
        4: n(4, [2], { conditional: true, unlockNodes: [3] }),
        30: n(30, [3], { ascendancyName: 'Oracle', isAscendancyStart: true }),
        3: n(3, [30], { ascendancyName: 'Oracle' }),
      },
    };
  }

  it('leaves a locked conditional node out of the graph and adds it once unlocked', () => {
    expect(buildTreeGraph(gated(), 10).has(2)).toBe(false);
    expect(buildTreeGraph(gated(), 10, new Set([3])).get(1)?.has(2)).toBe(true);
  });

  it('cannot allocate a locked conditional node', () => {
    expect(toggleAllocation(gated(), 10, new Set([1]), 2)).toEqual([1]);
  });

  it('allocates an unlocked one, even through a graph built before the unlock', () => {
    const stale = buildTreeGraph(gated(), 10);
    expect(toggleAllocation(gated(), 10, new Set([1, 3]), 4, stale).sort()).toEqual([1, 2, 3, 4]);
    expect(toggleAllocation(gated(), 10, new Set([1, 3]), 4).sort()).toEqual([1, 2, 3, 4]);
  });

  it('allocates an unlocked one in weapon-set mode', () => {
    const stale = buildTreeGraph(gated(), 10);
    const next = toggleAllocationInMode(gated(), 10, { allocated: [1, 3], weaponSets: {} }, 2, 1, stale);
    expect(next.allocated.sort()).toEqual([1, 2, 3]);
    expect(next.weaponSets).toEqual({ 2: 1 });
  });

  it('removes a conditional node together with its unlock node', () => {
    const stale = buildTreeGraph(gated(), 10);
    expect(toggleAllocation(gated(), 10, new Set([1, 5, 6]), 6, stale).sort()).toEqual([1]);
    expect([...removalSet(stale, 10, new Set([1, 5, 6]), 6, gated())].sort()).toEqual([5, 6]);
  });

  it('shows the same removal in the weapon-set preview and toggle', () => {
    const stale = buildTreeGraph(gated(), 10);
    const current = { allocated: [1, 5, 6], weaponSets: { 5: 1 as const } };
    expect([...weaponSetRemovalSet(stale, 10, new Set(current.allocated), current.weaponSets, 6, gated())].sort()).toEqual([5, 6]);
    expect(toggleAllocationInMode(gated(), 10, current, 6, 0, stale)).toEqual({ allocated: [1], weaponSets: {} });
  });

  it('keeps an unlocked conditional node when something unrelated goes', () => {
    const stale = buildTreeGraph(gated(), 10);
    expect(toggleAllocation(gated(), 10, new Set([1, 2, 3, 6]), 6, stale).sort()).toEqual([1, 2, 3]);
  });

  it('leaves ascendancy nodes alone when a main-tree node goes', () => {
    const stale = buildTreeGraph(gated(), 10);
    const next = toggleAllocationInMode(gated(), 10, { allocated: [1, 6, 3, 2], weaponSets: {} }, 6, 0, stale);
    expect(next.allocated.sort()).toEqual([1, 2, 3]);
  });

  it('blocks a conditional node locked again, even through a graph built while it was open', () => {
    const open = buildTreeGraph(gated(), 10, new Set([3]));
    expect(toggleAllocation(gated(), 10, new Set([1]), 2, open)).toEqual([1]);
    expect(toggleAllocationInMode(gated(), 10, { allocated: [1], weaponSets: {} }, 2, 0, open).allocated).toEqual([1]);
  });

  /** gated() plus 7, reachable both through the conditional 2 and through 8-9: the short way runs through 2. */
  function bypass(): TreeData {
    const base = gated();
    const n = (skill: number, links: number[]): TreeNode => node({ skill, connections: links.map((id) => ({ id })) });

    return {
      ...base,
      nodes: {
        ...base.nodes,
        10: n(10, [1, 8]),
        2: { ...base.nodes[2]!, connections: [{ id: 1 }, { id: 4 }, { id: 7 }] },
        7: n(7, [2, 9]),
        8: n(8, [10, 9]),
        9: n(9, [8, 7]),
      },
    };
  }

  it('drops main-tree nodes that only hung off the conditional ones, with their weapon-set tags', () => {
    const allocated = toggleAllocation(bypass(), 10, new Set([3]), 7);
    expect(allocated.sort()).toEqual([1, 2, 3, 7]);
    const current = { allocated, weaponSets: { 2: 1 as const, 7: 1 as const } };
    expect(toggleAscendancyAllocation(bypass(), 'Oracle', current, 3, 10)).toEqual({ allocated: [1], weaponSets: {} });
    expect(clearAscendancyAllocation(bypass(), current, 'Oracle', 10)).toEqual({ allocated: [1], weaponSets: {} });
  });

  it('drops the main-tree nodes an ascendancy node unlocked when that node goes', () => {
    const current = { allocated: [1, 2, 4, 3], weaponSets: {} };
    expect(toggleAscendancyAllocation(gated(), 'Oracle', current, 3, 10).allocated).toEqual([1]);
    expect(clearAscendancyAllocation(gated(), current, 'Oracle', 10).allocated).toEqual([1]);
  });

  it('never paths from an allocated conditional node that is locked (e.g. an imported build)', () => {
    const open = buildTreeGraph(gated(), 10, new Set([3]));
    expect(toggleAllocation(gated(), 10, new Set([1, 2]), 4, open).sort()).toEqual([1, 2]);
  });

  it('prunes every node left unconnected, as PoB does after any change, but never the start or an ascendancy node', () => {
    const withMastery: TreeData = {
      ...gated(),
      nodes: { ...gated().nodes, 1: { ...gated().nodes[1]!, connections: [{ id: 10 }, { id: 6 }, { id: 11 }] }, 11: node({ skill: 11, isMastery: true, connections: [{ id: 1 }] }) },
    };
    const g = buildTreeGraph(withMastery, 10);
    // 11 is a mastery, which no path reaches; 10 is the start and 3 an ascendancy node on its own panel.
    expect([...removalSet(g, 10, new Set([10, 1, 6, 11, 3]), 6, withMastery)].sort()).toEqual([11, 6].sort());
  });

  it('opens a conditional node only through a connected unlock node, so what a click adds a click can remove', () => {
    // start(10)-1-2(conditional, unlocked by 6)-4; 6 is allocated but cut off (6-7-8-1, with 7 and 8 unallocated).
    const n = (skill: number, links: number[], extra: Partial<TreeNode> = {}): TreeNode =>
      node({ skill, connections: links.map((id) => ({ id })), ...extra });
    const cutOff: TreeData = {
      ...data(),
      nodes: {
        10: n(10, [1], { classesStart: ['Druid'] }),
        1: n(1, [10, 2, 8]),
        2: n(2, [1, 4], { conditional: true, unlockNodes: [6] }),
        4: n(4, [2]),
        6: n(6, [7]),
        7: n(7, [6, 8]),
        8: n(8, [7, 1]),
      },
    };
    // 4 stays out of reach, and the click still prunes the cut-off 6, as PoB keeps an allocation.
    expect(toggleAllocation(cutOff, 10, new Set([1, 6]), 4)).toEqual([1]);
    // Once 6 connects through 7 and 8, the branch opens and comes off again as a whole.
    const opened = toggleAllocation(cutOff, 10, new Set([1, 6, 7, 8]), 4);
    expect(opened.sort()).toEqual([1, 2, 4, 6, 7, 8]);
    expect(toggleAllocation(cutOff, 10, new Set(opened), 2).sort()).toEqual([1, 6, 7, 8]);
  });

  it('previews exactly the path a click adds', () => {
    const stale = buildTreeGraph(gated(), 10);
    const current = { allocated: [1, 3], weaponSets: {} };
    expect(allocationPath(gated(), 10, current, 4, 1, stale)).toEqual([2, 4]);
    expect(toggleAllocationInMode(gated(), 10, current, 4, 1, stale).allocated).toEqual([1, 3, 2, 4]);
    expect(allocationPath(gated(), 10, { allocated: [1], weaponSets: {} }, 4, 0, stale)).toBeNull();
    expect(allocationPath(gated(), 10, current, 1, 0, stale)).toBeNull(); // already allocated: a removal, not a path
  });

  it('keeps an allocated start, class or ascendancy, and ignores a click on the class start', () => {
    const current = { allocated: [10, 30, 3, 1], weaponSets: {} };
    expect(toggleAllocationInMode(gated(), 10, current, 6, 0).allocated).toEqual([10, 30, 3, 1, 6]);
    expect(toggleAllocationInMode(gated(), 10, current, 10, 0)).toBe(current);
  });

  it('links a node added on the fly through an edge listed on its neighbour only', () => {
    // The edge 1-2 is listed on 1 alone; 2 is conditional, so the graph gets it only once 3 unlocks it.
    const oneSided: TreeData = {
      ...gated(),
      nodes: { ...gated().nodes, 2: { ...gated().nodes[2]!, connections: [{ id: 4 }] } },
    };
    const stale = buildTreeGraph(oneSided, 10);
    expect(toggleAllocation(oneSided, 10, new Set([1, 3]), 2, stale).sort()).toEqual([1, 2, 3]);
  });

  it('previews the stale nodes a click prunes even when it adds nothing', () => {
    // 6 is cut off (its neighbour 1 is not allocated); 4 is out of reach (2 is locked).
    expect(allocationOutcome(gated(), 10, { allocated: [6], weaponSets: {} }, 4, 0)).toEqual({ add: [], remove: [6], promote: [] });
    expect(allocationPath(gated(), 10, { allocated: [6], weaponSets: {} }, 4, 0)).toBeNull();
  });

  it('previews nothing for an allocated target, even one cut off from the start', () => {
    expect(allocationPath(gated(), 10, { allocated: [4], weaponSets: {} }, 4, 0)).toBeNull();
  });

  it('leaves an imported locked node and its branch alone on an unrelated ascendancy click', () => {
    // 2 and 4 are allocated but locked (3 is missing): the ascendancy click on 3 unlocks them rather than pruning.
    const current = { allocated: [1, 2, 4], weaponSets: {} };
    const next = toggleAscendancyAllocation(gated(), 'Oracle', current, 3, 10);
    expect(next.allocated.sort()).toEqual([1, 2, 3, 4]);
  });
});
