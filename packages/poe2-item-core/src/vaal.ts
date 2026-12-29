/**
 * Vaal unique modifiers: what a Vaal Cultivation Orb puts on a unique. "Replaces up to 2 modifiers on a Corrupted Vaal
 * Unique" (`CurrencyItems.Description`).
 */

import { isVaalUnique } from '@poe2-toolkit/mod-extractor/rolls';

import { own } from './own.js';
import { isTransformed, ofItsHands } from './stonefist.js';
import type { CoreBase, CoreMod, ItemInstance, ItemMod } from './types.js';

/** How many modifiers the orb replaces at most. */
const VAAL_MODS = 2;

/** `Origin.Id` of the uniques it changes. */
const VAAL = 'Vaal';

/** The data they are read against. */
interface VaalData {
  items: Readonly<Record<string, CoreBase>>;
  mods?: Readonly<Record<string, CoreMod>>;
}

/** Whether a mod of an item is a Vaal unique modifier. */
export function isVaalMod(data: Pick<VaalData, 'mods'>, id: string): boolean {
  const mod = own(data.mods, id);

  return mod !== undefined && isVaalUnique(mod);
}

/** Why a Vaal unique modifier does not go on a unique. */
export type VaalModProblem = 'not-in-definition' | 'not-corrupted' | 'duplicate' | 'limit';

/**
 * Why each of the Vaal unique modifiers given does not go on a unique after those before it, or `null`: one the unique
 * takes no such modifier for (of another origin, or a modifier of Fists of Stone on another base and the other way
 * round), one on an item not corrupted, one it has already, one over the two an orb replaces. One that does not go on
 * replaced none of the unique's own.
 */
export function vaalModProblems(
  data: VaalData,
  { unique, base, corrupted }: Pick<ItemInstance, 'base' | 'corrupted'> & { unique: string },
  vaal: readonly ItemMod[],
): (VaalModProblem | null)[] {
  const taken = own(data.items, unique)?.origin?.id === VAAL;
  const transformed = isTransformed(data, own(data.items, base) ?? {});
  const held = new Set<string>();

  return vaal.map(({ id }) => {
    // Told by the mods (isVaalMod), so they are there.
    if (!taken || !ofItsHands(data.mods!, id, transformed)) {
      return 'not-in-definition';
    }

    if (corrupted !== true) {
      return 'not-corrupted';
    }

    if (held.has(id)) {
      return 'duplicate';
    }

    if (held.size >= VAAL_MODS) {
      return 'limit';
    }

    held.add(id);

    return null;
  });
}

/**
 * The modifiers of a unique's own that its Vaal ones may not have replaced: every one it lacks where it lacks more than
 * it has Vaal ones, as nothing says which of them those are, else none. It may lack fewer: some uniques have a hidden
 * modifier to replace (`UniqueMutatedVaalHiddenNonStat`), which no definition lists.
 */
export function notReplaced<T extends { id: string }>(lines: readonly T[], mods: readonly ItemMod[], vaal: number): T[] {
  const lacking = lines.filter(({ id }) => !mods.some((mod) => mod.id === id));

  return lacking.length > vaal ? lacking : [];
}
