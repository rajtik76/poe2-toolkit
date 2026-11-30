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
  toggleAllocationInMode,
  toggleAscendancyAllocation,
} from '../src/index.js';
import type { AllocMode, TreeData, WeaponSet } from '../src/index.js';
import { tree, treeDataAvailable } from './treeData.js';

interface State {
  allocated: number[];
  weaponSets: Record<number, WeaponSet>;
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

  describe('jewel socket on a weapon-set path (PoB headless)', () => {
    const SOCKET = 60735;

    it('a set path ending at the socket keeps the path, not the socket', () => {
      const state = toggleAllocationInMode(data, RANGER, empty, SOCKET, 1);
      expect(state.allocated).not.toContain(SOCKET);
      expect(state.allocated).toHaveLength(9); // PoB: 9 set I nodes
      expect(Object.keys(state.weaponSets)).toHaveLength(9);
      expect(allocationPath(data, RANGER, empty, SOCKET, 1)).toEqual(state.allocated);
    });

    it('clicking the socket in set mode next to the set branch changes nothing', () => {
      const branch = toggleAllocationInMode(data, RANGER, empty, 35901, 1);
      expect(toggleAllocationInMode(data, RANGER, branch, SOCKET, 1)).toEqual(branch);
    });

    it('clicking the socket in basic mode promotes the whole branch', () => {
      const branch = toggleAllocationInMode(data, RANGER, empty, 35901, 1);
      const state = toggleAllocationInMode(data, RANGER, branch, SOCKET, 0);
      expect(state.allocated).toHaveLength(10);
      expect(state.weaponSets).toEqual({});
    });

    it('a basic click past the socket roots at the nearer set branch and promotes it', () => {
      let state = alloc(RANGER, empty, 56651, 0);
      state = toggleAllocationInMode(data, RANGER, state, 35901, 1);
      const outcome = allocationOutcome(data, RANGER, state, 11825, 0);
      expect(outcome?.add).toEqual([60735, 11825]);
      expect(outcome?.promote.length).toBe(8);
      state = toggleAllocationInMode(data, RANGER, state, 11825, 0);
      expect(modes(state)).toEqual(
        [6772, 11825, 16460, 28050, 35901, 38143, 43746, 56651, 60505, 60735, 63888].map((id) => `${id}:0`),
      );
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

  describe("Pathfinder's paths (PoB headless)", () => {
    it('roots main-tree nodes at the chosen path and drops them when the choice changes', () => {
      let state = asc(RANGER, 'Pathfinder', empty, 57253); // Path of the Warrior
      expect(modes(state)).toEqual(['12183:0', '16433:0', '57253:0']);
      state = alloc(RANGER, state, 3936, 0); // Melee Damage, next to the Warrior's start
      expect(state.allocated).toContain(3936);
      const outcome = ascendancyOutcome(data, 'Pathfinder', state, 12795, RANGER);
      expect(outcome?.add).toEqual([12795]);
      expect([...(outcome?.remove ?? [])].sort((a, b) => a - b)).toEqual([3936, 57253]);
      state = asc(RANGER, 'Pathfinder', state, 12795); // Path of the Sorceress
      expect(modes(state)).toEqual(['12183:0', '12795:0', '16433:0']);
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
