/**
 * The passive-point side of an allocation, as Path of Building counts it (`PassiveSpec:CountAllocNodes` and the
 * `ExtraPoints` mod): which allocated nodes cost a point, and how many extra points the allocated nodes grant.
 */

import type { TreeData, WeaponSet } from '../types.js';
import { effectiveStatLines } from './variants.js';
import type { VariantChoices } from './variants.js';
import { WEAPON_SETS } from './weaponSets.js';

/** PoB's `ExtraPoints` mod: "Grants 4 Passive Skill Points" (Pathfinder's paths, ascendancy point nodes). */
const GRANTS_PASSIVE_POINTS = /^grants (\d+) passive skill points?$/i;

export interface PointUsage {
  /** Main-tree nodes that cost a point: weapon-set nodes included, the class start and free nodes not. */
  main: number;
  /** Ascendancy nodes that cost an ascendancy point: neither the ascendancy start nor a multiple-choice option. */
  ascendancy: number;
  /** The nodes counted in `main` that are tagged with each weapon set. */
  weaponSets: Record<WeaponSet, number>;
}

/**
 * Counts an allocation's points as PoB's `CountAllocNodes` does. Budget rules sit on top: a node allocated in several
 * weapon sets is paid once, so the basic points spent are `main` less every set's count but the largest. Compare `main`
 * with `TreeData.points.basic` plus {@link passivePointBonus}, and each set with `TreeData.points.weaponSet` plus
 * `weaponSetPointBonus`.
 */
export function pointUsage(data: TreeData, allocation: { allocated: readonly number[]; weaponSets?: Readonly<Record<number, WeaponSet>> }): PointUsage {
  const usage: PointUsage = { main: 0, ascendancy: 0, weaponSets: Object.fromEntries(WEAPON_SETS.map((set) => [set, 0])) as Record<WeaponSet, number> };

  for (const id of new Set(allocation.allocated)) {
    const node = data.nodes[id];

    if (!node || node.classesStart?.length || node.isAscendancyStart || node.isFreeAllocate) {
      continue;
    }

    if (node.ascendancyName) {
      usage.ascendancy += node.isMultipleChoiceOption ? 0 : 1;
      continue;
    }

    usage.main++;
    const set = allocation.weaponSets?.[id];

    // Only a node that costs a point counts towards its set, so `main` less the sets never goes below what was spent.
    if (set !== undefined) {
      usage.weaponSets[set]++;
    }
  }

  return usage;
}

/**
 * Passive points the allocated nodes grant ("Grants 4 Passive Skill Points"), read off each node's effective stats, so a
 * variant node speaks through its pick. As PoB's `ExtraPoints`, they raise the main-tree budget.
 */
export function passivePointBonus(data: TreeData, allocated: Iterable<number>, variantChoices?: VariantChoices): number {
  return effectiveStatLines(data, allocated, variantChoices).reduce(
    (sum, line) => sum + Number(GRANTS_PASSIVE_POINTS.exec(line)?.[1] ?? 0),
    0,
  );
}
