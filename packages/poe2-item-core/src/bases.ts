/** The base an item is read as: its base's entry, or the row of the base's name it names. */

import { own } from './own.js';
import type { CoreBase, ItemInstance } from './types.js';

/**
 * The base an item is read as: the entry of its `base`, or, where it names a `baseVariant`, that row of the base's
 * name (item-extractor's `baseVariants`: a Shrine Sceptre that grants Purity of Ice, a Two-Stone Ring of its own pair of
 * resistances). `undefined` where the data has no such base or the base no such row.
 */
export function itemBase<B extends CoreBase>(
  data: { items: Readonly<Record<string, B>> },
  item: Pick<ItemInstance, 'base' | 'baseVariant'>,
): B | NonNullable<B['baseVariants']>[number] | undefined {
  return baseRow(data, item);
}

/** {@link itemBase} for bases of any shape: what a function that reads a few fields of a base goes by. */
export function baseRow<B extends { baseVariants?: readonly { id: string }[] | null }>(
  data: { items: Readonly<Record<string, B>> },
  item: Pick<ItemInstance, 'base' | 'baseVariant'>,
): B | NonNullable<B['baseVariants']>[number] | undefined {
  const base = own(data.items, item.base);

  return item.baseVariant === undefined ? base : base?.baseVariants?.find((variant) => variant.id === item.baseVariant);
}
