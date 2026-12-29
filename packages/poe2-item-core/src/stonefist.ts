/**
 * Gloves as a Martial Artist with Way of the Stonefist wears them: "Gloves you equip have their Base Type transformed to
 * Fists of Stone while equipped, and their Explicit Modifiers are transformed into more powerful related Modifiers".
 */

import { itemBase } from './bases.js';
import { uniqueDefinition } from './definitions.js';
import { own } from './own.js';
import type { CoreBase, CoreMod, ItemCoreData, ItemInstance, UniqueDefinition, UniqueModLine } from './types.js';

/** The data the transformed items are read against: the bases, the mods, the uniques' definitions. */
interface StonefistData extends Pick<ItemCoreData, 'uniques'> {
  items: Readonly<Record<string, CoreBase>>;
  mods?: Readonly<Record<string, CoreMod>>;
}

/** Each ordinary mod's transformed one, by its id, kept per mod data. */
const TWINS = new WeakMap<object, ReadonlyMap<string, string>>();

function twinsOf(mods: Readonly<Record<string, CoreMod>>): ReadonlyMap<string, string> {
  let twins = TWINS.get(mods);

  if (twins === undefined) {
    twins = new Map(Object.entries(mods).flatMap(([id, { transformedFrom }]) => (typeof transformedFrom === 'string' ? [[transformedFrom, id] as const] : [])));
    TWINS.set(mods, twins);
  }

  return twins;
}

/**
 * Whether a base is one gloves turn into, Fists of Stone or its Runeforged one: its implicits are such modifiers
 * (mod-extractor's `transformedFrom`). `false` without `data.mods`.
 */
export function isTransformed(data: Pick<StonefistData, 'mods'>, base: Pick<CoreBase, 'implicits'>): boolean {
  return (base.implicits ?? []).some((id) => own(data.mods, id)?.transformedFrom !== undefined);
}

/**
 * Whether a mod is one of the hands it is on: on a base gloves turn into, none that has a transformed one, on any other
 * base none that is one.
 */
export function ofItsHands(mods: Readonly<Record<string, CoreMod>>, id: string, transformed: boolean): boolean {
  return transformed ? !twinsOf(mods).has(id) : typeof own(mods, id)?.transformedFrom !== 'string';
}

/**
 * The definition a unique item is read by: its unique's (`data.uniques`), or, for gloves on a base they turn into, that
 * definition as transformed: on that base with its implicits, each explicit's transformed modifier in its place at the
 * modifier's own ranges, its sockets and its choices kept. A line without a transformed modifier stays as it is; what the
 * game makes of it we have not seen. `undefined` for an item that names no unique or one without a definition.
 */
export function itemDefinition(data: StonefistData, item: Pick<ItemInstance, 'unique' | 'base'>): UniqueDefinition | undefined {
  const definition = item.unique === undefined ? undefined : uniqueDefinition(data, item.unique);
  const base = itemBase(data, { base: item.base });

  if (definition === undefined || base === undefined || !isTransformed(data, base)) {
    return definition;
  }

  // Of another class, it does not turn into this base. Data of a few items (tooltip-core's `instanceData`) lacks its own base.
  const natural = own(data.items, definition.base);

  if (natural !== undefined && natural.itemClass !== base.itemClass) {
    return definition;
  }

  // A transformed base is told by its mods.
  const twins = twinsOf(data.mods!);
  const transformed: UniqueDefinition = {
    ...definition,
    base: item.base,
    // Read off a base with implicits.
    implicits: base.implicits!.map((id) => ({ id })),
    explicits: definition.explicits.map((line): UniqueModLine => {
      const twin = line.id === undefined ? undefined : twins.get(line.id);

      return twin === undefined ? line : { id: twin, ...(line.when !== undefined && { when: line.when }) };
    }),
    // An option may name a base of its own, which the item is not on now.
    ...(definition.choices !== undefined && {
      choices: definition.choices.map((choice) => ({
        ...choice,
        options: choice.options.map(({ id, label, variant }) => ({ id, label, ...(variant !== undefined && { variant }) })),
      })),
    }),
  };

  delete transformed.baseVariant;

  return transformed;
}
