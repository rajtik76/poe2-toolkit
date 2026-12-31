/** An item's socketed augments, looked up. */

import type { ResolvedItemInput } from './resolvedItem.js';
import type { TooltipAugment } from './types.js';

/** An augment in an item's socket, with what the input says of it. */
export interface SocketedAugment {
  augment: TooltipAugment;
  bonded: boolean;
  /** Its slots that apply: its own, else the item's; `null` where nothing says them. */
  slots: readonly string[] | null;
}

/**
 * The augments of the input, looked up in `augmentData`.
 *
 * @throws for one it does not have.
 */
export function socketedOf({ augments = [], augmentData = {}, augmentSlots }: Pick<ResolvedItemInput, 'augments' | 'augmentData' | 'augmentSlots'>): SocketedAugment[] {
  return augments.map(({ id, bonded = false, slots = augmentSlots ?? null }) => {
    if (!Object.hasOwn(augmentData, id)) {
      throw new Error(`no augment "${id}"`);
    }

    return { augment: augmentData[id]!, bonded, slots };
  });
}
