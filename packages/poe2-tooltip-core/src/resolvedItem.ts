/** An item's tooltip input with its base and its unique looked up by their ids. */

import { own } from './own.js';
import { TooltipInputError } from './problems.js';
import type { TooltipProblem } from './problems.js';
import type { ItemTooltipInput, TooltipItem, TooltipRarity } from './types.js';

/** What names an item in an input. */
type ItemIds = Pick<ItemTooltipInput, 'base' | 'unique' | 'items'>;

/** What the ids stand for: what the tooltip and the functions beside it read. */
export interface ItemEntries {
  /** The base's name, or a unique's whose base is not given. */
  name: string;
  /** The base's entry, or the unique's without one. */
  item: TooltipItem;
  limit?: number | null;
  origin?: TooltipItem['origin'];
}

/** An input of an item with its entries in place of its ids. */
export type Resolved<I extends ItemIds> = Omit<I, keyof ItemIds> & ItemEntries;

/** The input of an item's tooltip, its entries looked up. */
export type ResolvedItemInput = Resolved<ItemTooltipInput>;

/**
 * The input with the base and the unique looked up. A unique on a base has its own name over the base's, its flavour
 * text, its limit and who made it; one without a base is drawn from its own entry.
 *
 * @throws {TooltipInputError} where the data has not both under their ids, or none is given: there is no item to draw.
 */
export function resolveItem<I extends ItemIds & { title?: string; flavourText?: ItemTooltipInput['flavourText']; rarity?: TooltipRarity }>(input: I): Resolved<I> {
  const { base, unique, items, ...rest } = input;
  const problems: TooltipProblem[] = [];
  const entry = (path: 'base' | 'unique', id: string | undefined): TooltipItem | undefined => {
    const found = id === undefined ? undefined : own(items, id);

    // A base's id names no unique, nor a unique's a base.
    if (id !== undefined && (found === undefined || (found.rarity === 'unique') !== (path === 'unique'))) {
      problems.push({ severity: 'error', code: 'unknown-id', path, id });
    }

    return found;
  };
  const ofBase = entry('base', base);
  const ofUnique = entry('unique', unique);
  const item = ofBase ?? ofUnique;

  if (base === undefined && unique === undefined) {
    problems.push({ severity: 'error', code: 'missing-id', path: 'base' });
  }

  if (item === undefined || problems.length > 0) {
    throw new TooltipInputError(`no item to build a tooltip of: ${problems.map(({ path, id }) => (id === undefined ? `no ${path}` : `${path} "${id}"`)).join(', ')}`, problems);
  }

  return {
    ...rest,
    name: item.name,
    item,
    ...(ofUnique !== undefined && { rarity: input.rarity ?? 'unique', limit: ofUnique.limit ?? null, origin: ofUnique.origin ?? null }),
    ...(ofUnique !== undefined && ofBase !== undefined && { title: ofUnique.name, flavourText: input.flavourText === undefined ? ofUnique.flavourText : input.flavourText }),
  } as Resolved<I>;
}

/** The input of a function beside the tooltip, by the ids of its item: what it reads of a resolved one, the entries left out. */
export type ByIds<I> = Omit<I, keyof ItemEntries> & ItemIds;
