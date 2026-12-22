import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { SceneSlot } from '@poe2-toolkit/paperdoll-scene';

/** An item as the sheet names it: its unique's name, else its base's. */
export function itemName(item: ItemInstance): string {
  return item.unique ?? item.base;
}

/** What a slot holds as the sheet reads it: its item, or that it is locked or empty. */
export function holds(slot: SceneSlot): string {
  if (slot.item !== null) {
    return itemName(slot.item.item);
  }

  return slot.locked !== null ? 'locked' : 'empty';
}
