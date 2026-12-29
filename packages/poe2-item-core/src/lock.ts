import type { ItemInstance } from './types.js';

/** The item without Hinekora's Lock: "The Lock is removed when this item is modified" (`ItemPopupHinekorasLockFunctionText`). */
export function unlocked(item: ItemInstance): ItemInstance {
  const rest = { ...item };

  delete rest.hinekorasLock;

  return rest;
}
