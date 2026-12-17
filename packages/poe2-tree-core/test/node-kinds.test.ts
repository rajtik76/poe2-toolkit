import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import { allocationOutcome, buildTreeGraph, toggleAllocationInMode, toggleAscendancyAllocation } from '../src/index.js';
import type { TreeData, TreeNode } from '../src/index.js';

function node(skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: connections.map((id) => ({ id })), name: '', icon: '', stats: [], ...extra };
}

/** Ascendancy start 10 - choice 11 with options 12 and 13; option 12 leads on to 14. Main tree: start 0 - 1. */
function choiceData(): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      0: node(0, [1], { classesStart: ['Ranger'] }),
      1: node(1, [0]),
      10: node(10, [11], { ascendancyName: 'Pathfinder', isAscendancyStart: true }),
      11: node(11, [10, 12, 13], { ascendancyName: 'Pathfinder', isMultipleChoice: true }),
      12: node(12, [11, 14], { ascendancyName: 'Pathfinder', isMultipleChoiceOption: true }),
      13: node(13, [11], { ascendancyName: 'Pathfinder', isMultipleChoiceOption: true }),
      14: node(14, [12], { ascendancyName: 'Pathfinder' }),
    },
    classes: [],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

describe('multiple-choice ascendancy nodes', () => {
  const data = choiceData();

  it('picking an option drops the other one and the nodes only it connects', () => {
    const next = toggleAscendancyAllocation(data, 'Pathfinder', { allocated: [1, 11, 12, 14], weaponSets: {} }, 13, 0);

    expect(next.allocated.sort((a, b) => a - b)).toEqual([1, 11, 13]);
  });

  it('previews what a choice switch drops along with what it adds (main tree)', () => {
    // The same choice, on the main tree: start 0 - 1 - choice 21 with options 22 (leading on to 24) and 23.
    const main: TreeData = {
      ...data,
      nodes: {
        ...data.nodes,
        1: node(1, [0, 21]),
        21: node(21, [1, 22, 23], { isMultipleChoice: true }),
        22: node(22, [21, 24], { isMultipleChoiceOption: true }),
        23: node(23, [21], { isMultipleChoiceOption: true }),
        24: node(24, [22]),
      },
    };
    const current = { allocated: [1, 21, 22, 24], weaponSets: {} };
    expect(allocationOutcome(main, 0, current, 23, 0)).toEqual({ add: [23], remove: [22, 24], promote: [] });
    expect(toggleAllocationInMode(main, 0, current, 23, 0).allocated).toEqual([1, 21, 23]);
  });

  it('leaves ascendancy nodes to toggleAscendancyAllocation', () => {
    const current = { allocated: [11], weaponSets: {} };
    expect(allocationOutcome(data, 0, current, 12, 0)).toBeNull();
    expect(toggleAllocationInMode(data, 0, current, 12, 0)).toBe(current);
  });

  it('ignores a click on the ascendancy start, allocated or not', () => {
    const current = { allocated: [10, 11], weaponSets: {} };
    expect(toggleAscendancyAllocation(data, 'Pathfinder', current, 10, 0)).toBe(current);
  });

  it('pathing to a node past an option switches to that option', () => {
    const next = toggleAscendancyAllocation(data, 'Pathfinder', { allocated: [11, 13], weaponSets: {} }, 14, 0);

    expect(next.allocated.sort((a, b) => a - b)).toEqual([11, 12, 14]);
  });

  it('keeps an option allocated on its own', () => {
    const next = toggleAscendancyAllocation(data, 'Pathfinder', { allocated: [], weaponSets: {} }, 12, 0);

    expect(next.allocated.sort((a, b) => a - b)).toEqual([11, 12]);
  });
});

describe('socket holders', () => {
  it('stay basic: a set click leaves them be, a basic click allocates them basic', () => {
    const data: TreeData = {
      ...choiceData(),
      nodes: {
        0: node(0, [1], { classesStart: ['Witch'] }),
        1: node(1, [0, 2]),
        2: node(2, [1], { containJewelSocket: true }),
      },
    };

    const current = { allocated: [1], weaponSets: {} };
    expect(toggleAllocationInMode(data, 0, current, 2, 1, buildTreeGraph(data))).toBe(current);

    const next = toggleAllocationInMode(data, 0, current, 2, 0, buildTreeGraph(data));
    expect(next.allocated).toContain(2);
    expect(next.weaponSets[2]).toBeUndefined();
  });
});

describe('normalizeGggTree node kinds', () => {
  it('carries the choice, free, socket-holder and body-armour flags', () => {
    const raw: GggTreeJson = {
      groups: { '1': { x: 0, y: 0, orbits: [0], nodes: [1, 2, 3, 4, 5] } },
      nodes: {
        '1': { skill: 1, group: 1, isMultipleChoice: true },
        '2': { skill: 2, group: 1, isMultipleChoiceOption: true },
        '3': { skill: 3, group: 1, isFreeAllocate: true },
        '4': { skill: 4, group: 1, containJewelSocket: true },
        '5': { skill: 5, group: 1, applyToArmour: true },
        '6': { skill: 6, group: 1, hideConnection: true },
      },
      classes: [],
      min_x: 0,
      min_y: 0,
      max_x: 0,
      max_y: 0,
    };
    const { nodes } = normalizeGggTree(raw, '0_5');

    expect(nodes[1]?.isMultipleChoice).toBe(true);
    expect(nodes[2]?.isMultipleChoiceOption).toBe(true);
    expect(nodes[3]?.isFreeAllocate).toBe(true);
    expect(nodes[4]?.containJewelSocket).toBe(true);
    expect(nodes[5]?.applyToArmour).toBe(true);
    // The old name stands for the new flag; GGG's export has the new one alone.
    expect(nodes[5]?.hideConnection).toBe(true);
    expect(nodes[6]?.hideConnection).toBe(true);
    expect(nodes[6]?.applyToArmour).toBeUndefined();
  });
});
