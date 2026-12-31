/** The base an item is read as. */

import { own } from './own.js';
import type { CoreBase, ItemInstance } from './types.js';

/** The entry of the item's `base`, by the game's id; `undefined` where the data has none. */
export function itemBase<B = CoreBase>(data: { items: Readonly<Record<string, B>> }, item: Pick<ItemInstance, 'base'>): B | undefined {
  return own(data.items, item.base);
}
