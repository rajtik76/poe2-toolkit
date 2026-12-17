/**
 * Allocation parity with Path of Building, on the real tree. The first block ports PoB's own weapon-set specs
 * (spec/System/TestPassiveSpec_spec.lua) one to one. The rest replays scenarios run through PoB headless; the expected
 * sets are what PoB returned. Where a path has two equally short routes, PoB's pick depends on hash order, so those
 * cases assert the outcome rather than the exact nodes.
 */

import { describe, expect, it } from 'vitest';

import {
  allocationOutcome,
  allocationPath,
  ascendancyOutcome,
  buildTreeGraph,
  clearAscendancyAllocation,
  migrateVariantChoices,
  passivePointBonus,
  pruneAllocation,
  pointUsage,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
} from '../src/index.js';
import type { AllocMode, TreeData, WeaponSet } from '../src/index.js';
import { tree, treeDataAvailable } from './treeData.js';

interface State {
  allocated: number[];
  weaponSets: Record<number, WeaponSet>;
  variantChoices?: Record<number, number>;
}

const RANGER = 50459; // also the Huntress start
const TEMPLAR_POSITION = 61525; // the Druid's start

describe.runIf(treeDataAvailable())('allocation matches Path of Building', () => {
  const data: TreeData = treeDataAvailable() ? tree().data : ({} as TreeData);
  const empty: State = { allocated: [], weaponSets: {} };

  /** Like PoB's spec helper: allocates `id` in `mode` and checks the node took that mode. */
  const alloc = (start: number, state: State, id: number, mode: AllocMode): State => {
    const next = toggleAllocationInMode(data, start, state, id, mode, buildTreeGraph(data, start));
    expect(next.allocated).toContain(id);
    expect(next.weaponSets[id] ?? 0).toBe(mode);

    return next;
  };
  const asc = (start: number, ascendancy: string, state: State, id: number): State =>
    toggleAscendancyAllocation(data, ascendancy, state, id, start);
  /** Allocated ids with their mode, as `id:mode`, sorted by id. */
  const modes = (state: State): string[] =>
    [...state.allocated].sort((a, b) => a - b).map((id) => `${id}:${state.weaponSets[id] ?? 0}`);

  describe("PoB's weapon-set specs", () => {
    it('normal passive allocation promotes the shortest path instead of using a longer detour', () => {
      let state = alloc(RANGER, empty, 56651, 0);
      state = alloc(RANGER, state, 38143, 1);
      state = alloc(RANGER, state, 43923, 0);
      expect(state.weaponSets[38143]).toBeUndefined();
    });

    it('normal passive allocation preserves an unused weapon-set path', () => {
      let state = alloc(RANGER, empty, 56651, 0);
      state = alloc(RANGER, state, 35324, 0);
      state = alloc(RANGER, state, 35660, 1);
      state = alloc(RANGER, state, 18548, 1);
      state = alloc(RANGER, state, 28992, 0);
      expect(state.weaponSets[18548]).toBe(1);
      expect(state.weaponSets[35660]).toBe(1);
    });

    it('normal passive allocation promotes a required weapon-set path', () => {
      let state = alloc(RANGER, empty, 35660, 1);
      state = alloc(RANGER, state, 18548, 1);
      state = alloc(RANGER, state, 28992, 0);
      expect(state.weaponSets[18548]).toBeUndefined();
      expect(state.weaponSets[35660]).toBeUndefined();
    });

    it('weapon-set allocation cannot originate from another weapon set path', () => {
      let state = alloc(RANGER, empty, 56651, 0);
      state = alloc(RANGER, state, 35324, 0);
      state = alloc(RANGER, state, 35660, 1);
      state = alloc(RANGER, state, 18548, 1);
      state = alloc(RANGER, state, 28992, 2);
      expect(state.weaponSets[18548]).toBe(1);
      expect(state.weaponSets[35660]).toBe(1);
    });

    it('normal passives cannot stay connected through weapon-set-only paths', () => {
      let state = empty;

      for (const id of [56651, 35234, 6789, 4313, 28992]) {
        state = alloc(RANGER, state, id, 0);
      }

      state = alloc(RANGER, state, 35660, 1);
      state = alloc(RANGER, state, 18548, 1);
      state = toggleAllocationInMode(data, RANGER, state, 4313, 0);
      expect(state.allocated).not.toContain(28992);
      expect(state.weaponSets[35660]).toBe(1);
      expect(state.weaponSets[18548]).toBe(1);
    });
  });

  describe('jewel socket on a weapon-set path (PoB headless, 1_0)', () => {
    const SOCKET = 60735;

    it('a set click on the socket allocates nothing (PoB #2624)', () => {
      expect(toggleAllocationInMode(data, RANGER, empty, SOCKET, 1)).toEqual(empty);
      expect(allocationPath(data, RANGER, empty, SOCKET, 1)).toBeNull();
    });

    it('clicking the socket in set mode next to the set branch changes nothing', () => {
      const branch = toggleAllocationInMode(data, RANGER, empty, 35901, 1);
      expect(toggleAllocationInMode(data, RANGER, branch, SOCKET, 1)).toEqual(branch);
    });

    // The set branch to 35901 has two equally short routes; PoB's pick depends on hash order, so only the shape is pinned.
    it('clicking the socket in basic mode promotes the branch back to the basic tree, the tip past it stays in the set', () => {
      const branch = toggleAllocationInMode(data, RANGER, empty, 35901, 1);
      const state = toggleAllocationInMode(data, RANGER, branch, SOCKET, 0);
      expect(state.allocated).toContain(SOCKET);
      expect(state.allocated).toHaveLength(14); // PoB: 14 nodes
      expect(state.weaponSets).toEqual({ 35901: 1 });
    });

    it('a basic click past the socket roots at the set branch and promotes it', () => {
      let state = alloc(RANGER, empty, 56651, 0);
      state = toggleAllocationInMode(data, RANGER, state, 35901, 1);
      const outcome = allocationOutcome(data, RANGER, state, 11825, 0);
      expect(outcome?.add).toEqual([27500, 11825]);
      expect(outcome?.promote.length).toBe(8);
      state = toggleAllocationInMode(data, RANGER, state, 11825, 0);
      expect(modes(state)).toEqual(
        [6772, 11825, 16460, 27500, 28050, 35901, 38143, 43746, 56651, 60505, 63888].map((id) => `${id}:0`),
      );
    });

    // PoB's own spec ("weapon-set allocation paths around jewel sockets"), with what PoB allocates.
    it('a set path detours around an unallocated socket', () => {
      let state = alloc(RANGER, empty, 3775, 0);
      state = alloc(RANGER, state, 11153, 1);
      expect(state.allocated).not.toContain(23788);
      expect(modes(state)).toEqual([
        '1140:0', '3775:0', '5049:1', '10909:0', '11153:1', '13828:0', '15507:0', '16484:0', '16489:0', '17702:0',
        '18923:0', '20952:0', '23343:0', '24922:0', '26786:0', '34201:0', '42250:0', '45244:0', '48401:0', '48568:0',
        '49231:1', '51048:1', '58388:0',
      ]);
    });
  });

  describe('weapon set III (PoB headless, 1_0)', () => {
    it('paths and keeps set III nodes like any set', () => {
      let state = alloc(RANGER, empty, 35660, 3);
      state = alloc(RANGER, state, 18548, 3);
      expect(modes(state)).toEqual(['18548:3', '35234:3', '35660:3', '56651:3']);
    });
  });

  describe('Oracle, The Unseen Path (PoB headless)', () => {
    const unlocked = (): State => asc(TEMPLAR_POSITION, 'Oracle', empty, 5571);

    it('unlocks the cluster, and removing the unlock node drops only the conditional node', () => {
      let state = unlocked();
      state = toggleAllocationInMode(data, TEMPLAR_POSITION, state, 483, 0);
      expect(modes(state)).toEqual(['483:0', '5571:0', '6744:0', '10156:0', '11335:0', '13855:0', '53396:0', '64370:0']);
      expect(ascendancyOutcome(data, 'Oracle', state, 5571, TEMPLAR_POSITION)).toEqual({ add: [], remove: [5571, 483], promote: [] });
      state = asc(TEMPLAR_POSITION, 'Oracle', state, 5571);
      expect(modes(state)).toEqual(['6744:0', '10156:0', '11335:0', '13855:0', '53396:0', '64370:0']);
    });

    it('allocates a conditional node in a weapon set', () => {
      let state = unlocked();

      for (const id of [13855, 64370, 53396, 10156, 6744]) {
        state = alloc(TEMPLAR_POSITION, state, id, 0);
      }

      state = alloc(TEMPLAR_POSITION, state, 483, 1);
      expect(state.weaponSets).toEqual({ 483: 1 });
    });

    it('drops the conditional node on an ascendancy switch, where PoB keeps it allocated but hidden', () => {
      let state = unlocked();
      state = toggleAllocationInMode(data, TEMPLAR_POSITION, state, 483, 1);
      state = clearAscendancyAllocation(data, state, 'Oracle', TEMPLAR_POSITION);
      // The path to 483 was painted in set I too; only 483 itself goes.
      expect(modes(state)).toEqual(['6744:1', '10156:1', '13855:1', '53396:1', '64370:1']);
    });
  });

  // PoB's 1_0 tree has the paths as Path Seeker's variant effects; since 1.0.0.5 the game's data has them as nodes of
  // their own (`isMultipleChoiceOption`), allocated like any ascendancy node. The outcome PoB gave stays the expectation.
  describe("Pathfinder's paths (PoB headless on 1_0 then; the paths are nodes since 1.0.0.5)", () => {
    const SEEKER = 16433;
    const SORCERESS_PATH = 12795;
    const WARRIOR_PATH = 57253;

    it("roots main-tree nodes at the picked path's class start and drops them when the pick changes", () => {
      let state = asc(RANGER, 'Pathfinder', empty, SEEKER);
      expect(modes(state)).toEqual(['12183:0', '16433:0']); // PoB also lists the ascendancy start, 1583
      state = asc(RANGER, 'Pathfinder', state, WARRIOR_PATH);
      state = alloc(RANGER, state, 3936, 0); // Melee Damage, next to the Warrior's start
      expect(modes(state)).toEqual(['3936:0', '12183:0', '16433:0', '57253:0']);
      expect(passivePointBonus(data, state.allocated)).toBe(5); // the path's 4 and Passive Points' 1
      state = asc(RANGER, 'Pathfinder', state, SORCERESS_PATH);
      expect(modes(state)).toEqual(['12183:0', '12795:0', '16433:0']);
    });

    it('reads a build saved with the path as a variant pick as the path allocated', () => {
      const saved: State = { allocated: [12183, SEEKER, 3936], weaponSets: {}, variantChoices: { [SEEKER]: WARRIOR_PATH } };
      const migrated = migrateVariantChoices(data, saved);

      expect(modes(migrated)).toEqual(['3936:0', '12183:0', '16433:0', '57253:0']);
      expect(modes(pruneAllocation(data, RANGER, migrated))).toEqual(modes(migrated));
    });

    it("reads one saved with Path Seeker unpicked as the path it took then, the Sorceress's", () => {
      const saved: State = { allocated: [12183, SEEKER, 4739], weaponSets: {} }; // Spell Damage, beside the Sorceress's start
      const migrated = migrateVariantChoices(data, saved);

      expect(modes(migrated)).toEqual(['4739:0', '12183:0', '12795:0', '16433:0']);
      expect(modes(pruneAllocation(data, RANGER, migrated))).toEqual(modes(migrated));
    });
  });

  describe("Spirit Walker's Sacred Unity (PoB headless)", () => {
    const UNLOCKS = [41401, 62743, 46070];

    it('opens only with all three unlock nodes and goes with any of them', () => {
      let state = empty;
      expect(asc(RANGER, 'Spirit Walker', state, 28254)).toEqual(state);

      for (const id of UNLOCKS) {
        state = asc(RANGER, 'Spirit Walker', state, id);
      }

      expect(modes(state)).toEqual(['26294:0', '37769:0', '41401:0', '46070:0', '62424:0', '62743:0']);
      state = asc(RANGER, 'Spirit Walker', state, 28254);
      expect(state.allocated).toContain(28254);
      state = asc(RANGER, 'Spirit Walker', state, 62743);
      expect(modes(state)).toEqual(['26294:0', '37769:0', '41401:0', '46070:0', '62424:0']);
    });
  });
});

/**
 * Point counts on allocations PoB built itself, headless: its `CountAllocNodes` and the basic points `EstimatePlayerProgress`
 * shows (`normalPassives`). Both weapon-set cases are paths PoB took from the Ranger start; the ascendancy ones allocate
 * an ascendancy's lowest-id nodes, Smith of Kitava's free nodes among them.
 */
describe.runIf(treeDataAvailable())('point usage matches Path of Building', () => {
  const data: TreeData = treeDataAvailable() ? tree().data : ({} as TreeData);
  const cases: {
    name: string;
    ascendId?: string;
    allocated: number[];
    weaponSets: Record<number, WeaponSet>;
    expected: ReturnType<typeof pointUsage>;
  }[] = [
    {
      name: 'sets-1-2',
      allocated: [
        5314, 5702, 8569, 8616, 11672, 13411, 14543, 16460, 18548, 23091,
        24647, 24825, 28992, 29009, 29479, 31950, 34136, 34290, 35234, 35324,
        35660, 38143, 40783, 43746, 45885, 46300, 46819, 47177, 50459, 56045,
        56651, 57710, 57832, 58329, 59362, 61196, 63021,
      ],
      weaponSets: { 18548: 1, 28992: 2, 35234: 1, 35660: 1 },
      expected: { main: 36, basic: 35, ascendancy: 0, weaponSets: { 1: 3, 2: 1, 3: 0 } },
    },
    {
      name: 'sets-1-2-3',
      allocated: [
        1140, 3775, 5314, 5702, 8569, 8616, 10909, 11672, 13411, 13828,
        14543, 15507, 16460, 16484, 16489, 17702, 18548, 18923, 19104, 20952,
        23091, 23343, 24647, 24825, 24922, 26786, 28992, 29009, 29479, 29582,
        31950, 34136, 34201, 34290, 35234, 35324, 35660, 35987, 38143, 40783,
        42250, 43746, 43923, 45244, 45885, 46300, 46819, 47177, 48401, 48568,
        50459, 56045, 56651, 57710, 57832, 58329, 58388, 59362, 61196, 63021,
      ],
      weaponSets: {
        1140: 3, 3775: 3, 10909: 3, 13828: 3, 15507: 3, 16484: 3, 16489: 3, 17702: 3, 18548: 1, 18923: 3,
        19104: 3, 20952: 3, 23343: 3, 24922: 3, 26786: 3, 28992: 2, 29582: 3, 34201: 3, 35234: 1, 35660: 1,
        35987: 3, 42250: 3, 43923: 3, 45244: 3, 48401: 3, 48568: 3, 58388: 3,
      },
      expected: { main: 59, basic: 55, ascendancy: 0, weaponSets: { 1: 3, 2: 1, 3: 23 } },
    },
    {
      name: 'pathfinder', ascendId: 'Pathfinder',
      allocated: [16, 40, 1583, 9798, 12183, 39292, 50459],
      weaponSets: {},
      expected: { main: 0, basic: 0, ascendancy: 5, weaponSets: { 1: 0, 2: 0, 3: 0 } },
    },
    {
      name: 'abyssal-lich', ascendId: 'Abyssal Lich',
      allocated: [
        59, 2516, 2877, 2995, 8611, 17788, 20772, 23352, 23710, 26085,
        51142, 54447, 58751, 62797,
      ],
      weaponSets: {},
      expected: { main: 0, basic: 0, ascendancy: 12, weaponSets: { 1: 0, 2: 0, 3: 0 } },
    },
    {
      name: 'smith', ascendId: 'Smith of Kitava',
      allocated: [110, 5386, 5852, 8525, 9988, 9997, 13772, 14960, 47175],
      weaponSets: {},
      expected: { main: 0, basic: 0, ascendancy: 6, weaponSets: { 1: 0, 2: 0, 3: 0 } },
    },

  ];

  it.each(cases)('$name', ({ allocated, weaponSets, ascendId, expected }) => {
    expect(pointUsage(data, { allocated, weaponSets, ...(ascendId ? { ascendId } : {}) })).toEqual(expected);
  });
});
