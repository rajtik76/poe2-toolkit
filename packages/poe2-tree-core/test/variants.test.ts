import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import {
  alternateClassStarts,
  buildScene,
  buildTreeGraph,
  chooseVariant,
  chosenVariantOption,
  migrateVariantChoices,
  passivePointBonus,
  pruneAllocation,
  removalSet,
  toggleAllocation,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
  withVariantPicks,
} from '../src/index.js';
import type { ClassDef, TreeData, TreeNode } from '../src/index.js';

function node(skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: connections.map((id) => ({ id })), name: '', icon: '', stats: [], ...extra };
}

const SORCERESS_PATH = 900;
const WARRIOR_PATH = 901;

/**
 * Ranger start (0) - 1 - 2, where 2 unlocks only on the Warrior path (as Lessons in War's conduits unlock on a pick); the
 * Warrior's start (10) - 11 - 12, out of the Ranger's reach. Pathfinder: start (100) - Path Seeker (101), a variant node
 * whose picks open the Sorceress's or the Warrior's start, as in 1.0.
 */
function pathfinderData(): TreeData {
  const asc = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Pathfinder', ...extra });

  return {
    version: '1_0',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      0: node(0, [1], { classesStart: ['Ranger'] }),
      1: node(1, [0, 2]),
      2: node(2, [1], { conditional: true, unlockNodes: [WARRIOR_PATH] }),
      10: node(10, [11], { classesStart: ['Warrior'] }),
      11: node(11, [10, 12]),
      12: node(12, [11]),
      100: asc(100, [101], { isAscendancyStart: true }),
      101: asc(101, [100], {
        name: 'Path Seeker',
        icon: 'Art/Seeker.png',
        isMultipleChoiceVariant: true,
        options: [
          { id: SORCERESS_PATH, name: 'Path of the Sorceress', icon: 'Art/Sorc.png', stats: ["Can Allocate Passive Skills from the Sorceress's starting point"] },
          { id: WARRIOR_PATH, name: 'Path of the Warrior', icon: 'Art/War.png', stats: ["Can Allocate Passive Skills from the Warrior's starting point", 'Grants 4 Passive Skill Points'] },
        ],
      }),
    },
    classes: [
      { name: 'Ranger', startNode: 0, ascendancies: [] } as unknown as ClassDef,
      { name: 'Warrior', startNode: 10, ascendancies: [] } as unknown as ClassDef,
    ],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

describe('chosenVariantOption', () => {
  const seeker = pathfinderData().nodes[101]!;

  it('shows the node itself while it is unallocated and unpicked', () => {
    expect(chosenVariantOption(seeker, undefined, false)).toBeUndefined();
  });

  it('takes the first pick once allocated, as PoB does', () => {
    expect(chosenVariantOption(seeker, undefined, true)?.id).toBe(SORCERESS_PATH);
  });

  it('takes the picked variant', () => {
    expect(chosenVariantOption(seeker, { 101: WARRIOR_PATH }, true)?.id).toBe(WARRIOR_PATH);
  });

  it('is nothing for a plain node', () => {
    expect(chosenVariantOption(pathfinderData().nodes[1]!, { 1: 5 }, true)).toBeUndefined();
  });
});

describe('alternateClassStarts', () => {
  it("opens the picked path's class start", () => {
    expect(alternateClassStarts(pathfinderData(), [101], { 101: WARRIOR_PATH })).toEqual([10]);
  });

  it('opens nothing for a class the tree lacks', () => {
    expect(alternateClassStarts(pathfinderData(), [101], {})).toEqual([]);
  });

  it('opens the class start a path node of its own names, and skips an id the tree lacks', () => {
    expect(alternateClassStarts(pathNodesData(), [12345, WARRIOR_PATH], undefined)).toEqual([10]);
  });
});

describe("chooseVariant on Pathfinder's paths", () => {
  const data = pathfinderData();
  const seeker = toggleAscendancyAllocation(data, 'Pathfinder', { allocated: [], weaponSets: {} }, 101, 0);
  const warrior = chooseVariant(data, seeker, 101, WARRIOR_PATH, 0);

  it('records the pick', () => {
    expect(warrior).toEqual({ allocated: [101], weaponSets: {}, variantChoices: { 101: WARRIOR_PATH } });
  });

  it("roots main-tree nodes at the picked path's class start", () => {
    expect(toggleAllocationInMode(data, 0, seeker, 12, 0)).toBe(seeker);

    const next = toggleAllocationInMode(data, 0, warrior, 12, 0);
    expect(next.allocated.sort((a, b) => a - b)).toEqual([11, 12, 101]);
    expect(next.variantChoices).toEqual({ 101: WARRIOR_PATH });
  });

  it('drops them when another path is picked', () => {
    const rooted = toggleAllocationInMode(data, 0, warrior, 12, 0);
    const next = chooseVariant(data, rooted, 101, SORCERESS_PATH, 0);
    expect(next).toEqual({ allocated: [101], weaponSets: {}, variantChoices: { 101: SORCERESS_PATH } });
  });

  it('drops the pick and what it rooted with the node', () => {
    const rooted = toggleAllocationInMode(data, 0, warrior, 12, 0);
    const next = toggleAscendancyAllocation(data, 'Pathfinder', rooted, 101, 0);
    expect(next).toEqual({ allocated: [], weaponSets: {}, variantChoices: {} });
  });

  it('changes nothing for an unallocated node or an unknown pick', () => {
    const empty = { allocated: [], weaponSets: {} };
    expect(chooseVariant(data, empty, 101, WARRIOR_PATH, 0)).toBe(empty);
    expect(chooseVariant(data, seeker, 101, 12345, 0)).toBe(seeker);
  });

  it("draws the picked path's icon", () => {
    // No classes: the hub layout needs their art, the icon pick does not.
    const scene = buildScene({ ...data, classes: [] }, { allocation: { allocated: warrior.allocated, variantChoices: { 101: WARRIOR_PATH } } });
    expect(scene.nodes.find((placed) => placed.skill === 101)?.icon).toBe('Art/War.png');
  });
});

describe('normalizeGggTree variant nodes', () => {
  const raw: GggTreeJson = {
    groups: { 1: { x: 0, y: 0, orbits: [0], nodes: [16433] } },
    nodes: {
      16433: {
        skill: 16433, group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0, name: 'Path Seeker', icon: 'Art/Seeker.png', stats: [],
        isMultipleChoiceVariant: true,
        variantEffects: [
          { effect: 12795, stats: ["Can Allocate Passive Skills from the Sorceress's starting point"] },
          { effect: 57253, stats: ["Can Allocate Passive Skills from the Warrior's starting point"] },
        ],
      },
    },
    classes: [],
    skillOverrides: {
      57253: {
        skill: 57253, name: 'Path of the Warrior', icon: 'Art/War.png',
        stats: ["Can Allocate Passive Skills from the Warrior's starting point", 'Grants Skill: <underline>{Into The Shadows}'],
        flavourText: ['Old', 'road'],
      },
    },
    min_x: 0, min_y: 0, max_x: 1, max_y: 1,
  };

  it('turns the picks into options, in order, with name, icon and stats from the overrides', () => {
    const seeker = normalizeGggTree(raw, '1_0').nodes[16433]!;
    expect(seeker.isMultipleChoiceVariant).toBe(true);
    expect(seeker.options).toEqual([
      { id: 12795, name: '', icon: '', stats: ["Can Allocate Passive Skills from the Sorceress's starting point"] },
      {
        id: 57253, name: 'Path of the Warrior', icon: 'Art/War.png',
        stats: ["Can Allocate Passive Skills from the Warrior's starting point", 'Grants Skill: Into The Shadows'],
        statsMarkup: ["Can Allocate Passive Skills from the Warrior's starting point", 'Grants Skill: <underline>{Into The Shadows}'],
        flavourText: 'Old\nroad',
      },
    ]);
  });
});

describe('nodes a variant pick unlocks', () => {
  const data = pathfinderData();
  const seeker = toggleAscendancyAllocation(data, 'Pathfinder', { allocated: [1], weaponSets: {} }, 101, 0);
  const warrior = chooseVariant(data, seeker, 101, WARRIOR_PATH, 0);
  const sceneOf = (allocation: { allocated: number[]; variantChoices?: Record<number, number> }) =>
    buildScene({ ...data, classes: [] }, { allocation });

  it('counts the effective pick of an allocated variant node', () => {
    expect([...withVariantPicks(data, [1, 101], undefined)]).toEqual([1, 101, SORCERESS_PATH]);
    expect([...withVariantPicks(data, [1, 101], { 101: WARRIOR_PATH })]).toEqual([1, 101, WARRIOR_PATH]);
  });

  it('opens the node only on that pick', () => {
    expect(toggleAllocationInMode(data, 0, seeker, 2, 0)).toBe(seeker);
    expect(toggleAllocationInMode(data, 0, warrior, 2, 0).allocated).toContain(2);
    expect(sceneOf(seeker).nodes.some((placed) => placed.skill === 2)).toBe(false);
    expect(sceneOf(warrior).nodes.some((placed) => placed.skill === 2)).toBe(true);
  });

  it('drops the node when the pick changes or the variant node goes', () => {
    const opened = toggleAllocationInMode(data, 0, warrior, 2, 0);
    expect(chooseVariant(data, opened, 101, SORCERESS_PATH, 0).allocated).not.toContain(2);
    expect(toggleAscendancyAllocation(data, 'Pathfinder', opened, 101, 0).allocated).toEqual([1]);
  });

  it('keeps it when the pick is made again', () => {
    const opened = toggleAllocationInMode(data, 0, warrior, 2, 0);
    expect(chooseVariant(data, opened, 101, WARRIOR_PATH, 0).allocated).toContain(2);
  });
});

describe('the simple allocation API with variant picks', () => {
  const data = pathfinderData();
  const rooted = [101, 11, 12];

  it('keeps what the picked path roots', () => {
    expect(toggleAllocation(data, 0, new Set(rooted), 1, undefined, { 101: WARRIOR_PATH }).sort((a, b) => a - b)).toEqual([1, 11, 12, 101]);
    expect(toggleAllocation(data, 0, new Set(rooted), 1)).toEqual([101, 1]);
  });

  it('previews a removal under the picked path', () => {
    const graph = buildTreeGraph(data, 0, new Set(rooted));
    expect([...removalSet(graph, 0, new Set(rooted), 12, data, { 101: WARRIOR_PATH })]).toEqual([12]);
  });
});

describe('pruneAllocation', () => {
  const data = pathfinderData();
  const rooted = { allocated: [101, 11, 12], weaponSets: {} };

  it("keeps the nodes a picked path roots at another class's start", () => {
    const warrior = { ...rooted, variantChoices: { 101: WARRIOR_PATH } };
    expect(pruneAllocation(data, 0, warrior)).toBe(warrior);
  });

  it('drops them under the other pick', () => {
    expect(pruneAllocation(data, 0, rooted)).toEqual({ allocated: [101], weaponSets: {} });
  });
});

/**
 * Pathfinder as 1.0.0.5 has it: Path Seeker (101) is the parent of a pick-one set, its paths are nodes of their own
 * linked to it, the Warrior's path linked into the main tree beside the Warrior's start (11). Lessons in War (102) is
 * still a variant node.
 */
function pathNodesData(): TreeData {
  const old = pathfinderData();
  const asc = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Pathfinder', ...extra });
  const seeker = { ...old.nodes[101]! };

  delete seeker.options;
  delete seeker.isMultipleChoiceVariant;

  return {
    ...old,
    nodes: {
      ...old.nodes,
      101: { ...seeker, connections: [100, SORCERESS_PATH, WARRIOR_PATH].map((id) => ({ id })), isMultipleChoice: true },
      102: asc(102, [], { isMultipleChoiceVariant: true, options: [{ id: 990, name: 'Redblade', icon: '', stats: [] }] }),
      [SORCERESS_PATH]: asc(SORCERESS_PATH, [101], {
        isMultipleChoiceOption: true,
        stats: ["Can Allocate Passive Skills from the Sorceress's starting point"],
      }),
      [WARRIOR_PATH]: asc(WARRIOR_PATH, [11], {
        isMultipleChoiceOption: true,
        stats: ["Can Allocate Passive Skills from the Warrior's starting point", 'Grants 4 Passive Skill Points'],
      }),
    },
  };
}

describe('migrateVariantChoices', () => {
  const data = pathNodesData();

  it('allocates the path a saved pick of Path Seeker named, in place of the pick', () => {
    const saved = { allocated: [101, 11, 12], weaponSets: {}, variantChoices: { 101: WARRIOR_PATH, 102: 990 } };
    const next = migrateVariantChoices(data, saved);

    expect(next).toEqual({ allocated: [101, 11, 12, WARRIOR_PATH], weaponSets: {}, variantChoices: { 102: 990 } });
    expect(passivePointBonus(data, next.allocated, next.variantChoices)).toBe(4);
  });

  it('keeps the main-tree nodes the path roots, which the old pick no longer does', () => {
    const saved = { allocated: [101, 11, 12], weaponSets: {}, variantChoices: { 101: WARRIOR_PATH } };

    expect(pruneAllocation(data, 0, saved).allocated).toEqual([101]);
    expect(pruneAllocation(data, 0, migrateVariantChoices(data, saved)).allocated.sort((a, b) => a - b)).toEqual([11, 12, 101, WARRIOR_PATH]);
  });

  it('drops the pick of an unallocated Path Seeker, and keeps a path already allocated', () => {
    expect(migrateVariantChoices(data, { allocated: [1], variantChoices: { 101: WARRIOR_PATH } })).toEqual({ allocated: [1], variantChoices: {} });
    expect(migrateVariantChoices(data, { allocated: [101, SORCERESS_PATH, 999], variantChoices: { 101: WARRIOR_PATH } })).toEqual({
      allocated: [101, SORCERESS_PATH, 999],
      variantChoices: {},
    });
  });

  it('changes nothing it cannot place: no picks, a variant node, an unknown or unlinked pick', () => {
    const cases = [
      { allocated: [101] },
      { allocated: [102], variantChoices: { 102: 990 } },
      { allocated: [101], variantChoices: { 101: 12345, 555: WARRIOR_PATH } },
      { allocated: [1], variantChoices: { 1: WARRIOR_PATH } },
    ];

    for (const saved of cases) {
      expect(migrateVariantChoices(data, saved)).toBe(saved);
    }

    // Linked from the option's side alone counts; linked from neither side does not.
    const fromOption = { ...data, nodes: { ...data.nodes, 101: { ...data.nodes[101]!, connections: [{ id: 100 }] } } };
    const unlinked = { ...fromOption, nodes: { ...fromOption.nodes, [SORCERESS_PATH]: { ...data.nodes[SORCERESS_PATH]!, connections: [] } } };
    const saved = { allocated: [101], variantChoices: { 101: SORCERESS_PATH } };

    expect(migrateVariantChoices(fromOption, saved).allocated).toEqual([101, SORCERESS_PATH]);
    expect(migrateVariantChoices(unlinked, saved)).toBe(saved);
  });
});

describe('migrateVariantChoices on a Path Seeker saved without a pick', () => {
  // The ids of the game's data: Path Seeker 16433, the Sorceress's path 12795 (its first effect until 1.0.0.4), the Warrior's 57253.
  const asc = (skill: number, connections: number[], extra: Partial<TreeNode> = {}): TreeNode =>
    node(skill, connections, { ascendancyName: 'Pathfinder', ...extra });
  const data: TreeData = {
    ...pathfinderData(),
    nodes: {
      16433: asc(16433, [12795, 57253], { isMultipleChoice: true }),
      12795: asc(12795, [16433], { isMultipleChoiceOption: true }),
      57253: asc(57253, [16433], { isMultipleChoiceOption: true }),
    },
  };

  it('allocates the path it took then, the first', () => {
    expect(migrateVariantChoices(data, { allocated: [16433] })).toEqual({ allocated: [16433, 12795], variantChoices: {} });
  });

  it('takes the stored pick over the first, and leaves a build without Path Seeker or with its path as it is', () => {
    expect(migrateVariantChoices(data, { allocated: [16433], variantChoices: { 16433: 57253 } }).allocated).toEqual([16433, 57253]);

    const without = { allocated: [] };

    expect(migrateVariantChoices(data, without)).toBe(without);
    expect(migrateVariantChoices(data, { allocated: [16433, 57253] })).toEqual({ allocated: [16433, 57253], variantChoices: {} });
  });
});
