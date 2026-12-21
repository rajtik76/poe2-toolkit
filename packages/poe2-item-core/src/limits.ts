/**
 * How many sockets and how much quality one item may have: its base's, what its mods add or set, and what an
 * Exceptional base and corruption add, never more sockets than the cells it takes.
 */

import { itemBase } from './bases.js';
import { uniqueDefinition } from './definitions.js';
import { own } from './own.js';
import type { CoreBase, CoreMod, ItemInstance, UniqueDefinition } from './types.js';

/**
 * The data the limits read: the bases by name, the mods by id for what an item's mods add (none without them), and the
 * uniques' definitions for a unique's sockets.
 */
export interface LimitData {
  items: Readonly<Record<string, CoreBase>>;
  mods?: Readonly<Record<string, CoreMod>>;
  uniques?: readonly UniqueDefinition[];
}

/** "Has 3 Sockets": the item's count, whatever its base's. */
const HAS_SOCKETS = 'local_has_X_sockets';
/** "Has no Sockets". */
const NO_SOCKETS = 'local_has_no_sockets';
/** "+1 to maximum Sockets". */
const MORE_SOCKETS = 'local_item_max_sockets_+';
/** "Maximum Quality is 40%". */
const QUALITY_IS = 'local_maximum_quality_is_%';
/** "+20% to Maximum Quality". */
const MORE_QUALITY = 'local_maximum_quality_+';

/**
 * Each value of a stat on the item, from its mods: the item's implicits and explicits as rolled, and the base's
 * implicits the item lists no value for at the top of their range.
 */
export function statValues(data: LimitData, item: ItemInstance, base: CoreBase, stat: string): number[] {
  const listed = [...(item.implicits ?? []), ...(item.explicits ?? [])];
  const unlisted = (base.implicits ?? []).filter((id) => !listed.some((mod) => mod.id === id)).map((id) => ({ id, values: [] as readonly number[] }));

  return [...listed, ...unlisted].flatMap((mod) =>
    (own(data.mods, mod.id)?.rolls ?? []).flatMap((roll, index) => (roll.stat === stat ? [mod.values[index] ?? roll.max] : [])),
  );
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * The stats of the item's own mods (its implicits and explicits, the base's implicits), each once: what says which
 * augments and jewels it takes.
 * @throws When the item has mods and `data.mods` is not given: what goes in its sockets would be read wrong without them.
 */
export function itemStats(data: LimitData, item: ItemInstance, base: CoreBase): string[] {
  const ids = [...(item.implicits ?? []), ...(item.explicits ?? [])].map((mod) => mod.id).concat(base.implicits ?? []);

  if (ids.length > 0 && data.mods === undefined) {
    throw new Error(`${item.unique ?? item.base} has mods, and the data has none to read what goes in its sockets: give data.mods`);
  }

  return [...new Set(ids.flatMap((id) => (own(data.mods, id)?.rolls ?? []).map((roll) => roll.stat)))];
}

/**
 * The most sockets the item may have: its base's `maxSockets`, a unique's its definition's (`sockets`), a "Has N Sockets"
 * mod's count in place of either, none with "Has no Sockets"; plus
 * each "+N to maximum Sockets"; on a base that takes sockets past its limit (`socketCap` above `maxSockets`: weapons and
 * armour), one more for an Exceptional base and one more once corrupted. Never more than the cells the base takes. `0`
 * for a base the data lacks, for a unique with jewel sockets of its own and no `sockets` in its definition (Tabula Rasa,
 * corrupted or not: they take the place of its augment sockets), and once an augment destroyed the item's sockets
 * (`socketsDestroyedBy`: Cadigan's Epiphany).
 */
export function socketLimit(data: LimitData, item: ItemInstance): number {
  const base = itemBase(data, item);

  const definition = item.unique === undefined ? undefined : uniqueDefinition(data, item.unique);
  // A unique's own jewel sockets take the place of its augment sockets: Tabula Rasa has none, corrupted or not.
  const jewelsOnly = definition !== undefined && definition.sockets === undefined && (definition.jewelSockets ?? 0) > 0;

  if (base === undefined || jewelsOnly || item.socketsDestroyedBy !== undefined || statValues(data, item, base, NO_SOCKETS).length > 0) {
    return 0;
  }

  const natural = statValues(data, item, base, HAS_SOCKETS).at(-1) ?? definition?.sockets ?? base.maxSockets ?? 0;
  const past = (base.socketCap ?? 0) > (base.maxSockets ?? 0);
  const extra = past ? Number(item.exceptional === true) + Number(item.corrupted === true) : 0;
  const cells = (base.width ?? Infinity) * (base.height ?? Infinity);

  return Math.min(cells, natural + sum(statValues(data, item, base, MORE_SOCKETS)) + extra);
}

/**
 * The most quality the item may have: a "Maximum Quality is N%" mod's, else its base's plus each "+N% to Maximum
 * Quality". The base's is its `qualityCap` where every item of it can reach that (weapons and armour, by the Vaal
 * Infuser, which may leave it uncorrupted) or once the item is corrupted (a flask's or a charm's 23%), else its
 * `maxQuality`. `0` for a base the data lacks.
 */
export function qualityLimit(data: LimitData, item: ItemInstance): number {
  const base = itemBase(data, item);

  if (base === undefined) {
    return 0;
  }

  const set = statValues(data, item, base, QUALITY_IS).at(-1);

  if (set !== undefined) {
    return set;
  }

  const gear = (base.socketCap ?? 0) > (base.maxSockets ?? 0);
  const cap = gear || item.corrupted === true ? (base.qualityCap ?? base.maxQuality ?? 0) : (base.maxQuality ?? 0);

  return cap + sum(statValues(data, item, base, MORE_QUALITY));
}
