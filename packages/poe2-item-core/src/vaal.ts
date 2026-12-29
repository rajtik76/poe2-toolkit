/**
 * Vaal unique modifiers: what a Vaal Cultivation Orb puts on a unique. "Replaces up to 2 modifiers on a Corrupted Vaal
 * Unique" (`CurrencyItems.Description`).
 */

import { isVaalUnique } from '@poe2-toolkit/mod-extractor/rolls';

import { own } from './own.js';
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

/** Why one more Vaal unique modifier does not go on a unique that has `held` of them, or `null`. */
export function vaalModProblem(data: VaalData, { unique, corrupted }: Pick<ItemInstance, 'unique' | 'corrupted'>, held: number): 'not-in-definition' | 'not-corrupted' | 'limit' | null {
  if (unique === undefined || own(data.items, unique)?.origin?.id !== VAAL) {
    return 'not-in-definition';
  }

  if (corrupted !== true) {
    return 'not-corrupted';
  }

  return held >= VAAL_MODS ? 'limit' : null;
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
