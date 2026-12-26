/** Which items can be instilled with a notable, an enchantment a player puts on: an amulet, and what a mod or an augment makes so. */

import { itemBase } from './bases.js';
import { augmentStats } from './slots.js';
import type { SocketData } from './sockets.js';
import { itemStats } from './stats.js';
import type { ItemInstance } from './types.js';

/** The class the game instils of itself: "Can Enchant your Amulet with this notable". */
const AMULET = 'Amulet';

/** "Can be Instilled as though it was an Amulet": a unique's mod, and a Raven-Touched Shard in a helmet. */
const INSTILLABLE = 'local_item_can_be_instilled';

/**
 * Whether an item can be instilled with a notable: an amulet, an item with a mod that lets it, or one with such an augment
 * in a socket (a Raven-Touched Shard's helmet). `false` for a base the data lacks.
 *
 * @throws as `socketProblem` does: for an item with mods and data without them.
 */
export function canBeInstilled(data: SocketData, item: ItemInstance): boolean {
  const base = itemBase(data, item);

  if (base === undefined) {
    return false;
  }

  return base.itemClass === AMULET || itemStats(data, item, base).includes(INSTILLABLE) || augmentStats(data, item).some(({ stat }) => stat === INSTILLABLE);
}
