/**
 * What the allocated nodes say about weapon sets, read off their stat lines as PoB's ModParser does: whether a third
 * set exists and how many passive points turn into weapon-set points. A variant node speaks through its pick, so pass
 * the build's `variantChoices` (without them it counts as its first pick).
 */

import type { TreeData, WeaponSet } from '../types.js';
import { effectiveStats } from './variants.js';
import type { VariantChoices } from './variants.js';

/** Every weapon set, in order. The third exists only with a node that grants it, see {@link weaponSetCount}. */
export const WEAPON_SETS: readonly WeaponSet[] = [1, 2, 3];

/** PoB's `AdditionalWeaponSet` flag (Master at Arms' Manifold Master). */
const ADDITIONAL_WEAPON_SET = /^gain an additional weapon set$/i;

/** PoB's `PassivePointsToWeaponSetPoints` mod. */
const POINTS_TO_WEAPON_SET = /^(\d+) passive skill points? becomes? weapon set skill points?$/i;

/** The effective stat lines of the allocated nodes (a variant node's pick), a multi-line stat split into its lines. */
function statLines(data: TreeData, allocated: Iterable<number>, choices: VariantChoices | undefined): string[] {
  return [...allocated]
    .flatMap((id) => {
      const node = data.nodes[id];

      return node ? effectiveStats(node, choices).flatMap((stat) => stat.split('\n')) : [];
    })
    .map((line) => line.trim());
}

/**
 * How many weapon sets `allocated` gives: 3 while a node granting an additional set is allocated, else 2, as PoB's
 * `GetWeaponSetCount`. The engine never prunes set III nodes when the count drops (neither does PoB): gating the set III
 * paint mode is the caller's call.
 */
export function weaponSetCount(data: TreeData, allocated: Iterable<number>, variantChoices?: VariantChoices): 2 | 3 {
  return statLines(data, allocated, variantChoices).some((line) => ADDITIONAL_WEAPON_SET.test(line)) ? 3 : 2;
}

/**
 * Passive points the allocated nodes turn into weapon-set points ("6 Passive Skill Points become Weapon Set Skill
 * Points"), summed. As in PoB, each set may then hold `maxWeaponSetPoints` plus this many nodes; the basic budget stays
 * as it is, since the most used set is paid from it anyway.
 */
export function weaponSetPointBonus(data: TreeData, allocated: Iterable<number>, variantChoices?: VariantChoices): number {
  return statLines(data, allocated, variantChoices).reduce((sum, line) => sum + Number(POINTS_TO_WEAPON_SET.exec(line)?.[1] ?? 0), 0);
}
