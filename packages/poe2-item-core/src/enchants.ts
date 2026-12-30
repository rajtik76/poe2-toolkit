/** Which enchantments an item holds and how many: the notables it is instilled with, and a corruption's. */

import { itemBase } from './bases.js';
import { augmentStats } from './slots.js';
import type { SocketData } from './sockets.js';
import { itemStatIds, modStats } from './stats.js';
import type { CoreBase, ItemInstance } from './types.js';

/** The class the game instils of itself: "Can Enchant your Amulet with this notable". */
const AMULET = 'Amulet';

/** "Can be Instilled as though it was an Amulet": a unique's mod, and a Raven-Touched Shard in a helmet. */
const INSTILLABLE = 'local_item_can_be_instilled';

/** "Can have 3 additional Instilled Modifiers": Strugglescream's, the one amulet with four. */
const MORE_INSTILLED = 'local_item_can_have_x_additional_enchantments';

/**
 * The most notables of an item without that mod. Amulets with two are on trade (Distorted and Twisted ones, normal and not
 * corrupted, 1.0.1.2.2), and none that is no unique with three; nothing in the data says what lets them, so any item is let
 * have two.
 */
const INSTILLED = 2;

/** "Can be modified while Corrupted": Glimpse of Chaos's. */
const MODIFIED_WHILE_CORRUPTED = 'local_item_allow_modification_while_corrupted';

/**
 * The most enchantments corruption puts on an item: one of a Vaal Orb's, a second of an Architect's Orb's, which goes on an
 * item once ("Item is already Twice Corrupted"), or both at once ("On Corruption, Item gains two Enchantments"). No table
 * holds the number.
 */
const CORRUPTIONS = 2;

/** The most on an item that can be modified while corrupted: the eight corruptions of its own, each once. */
const OWN_CORRUPTIONS = 8;

/** The corruptions of one unique's own, by the start of their ids, and the stat of the unique they go on. */
const CORRUPTIONS_OF_ONE = [
  // "When stealing X, instead gain a random Shrine buff": they change what Headhunter steals ("When you kill a Rare
  // monster, you gain its Modifiers").
  { id: 'HeadhunterCorruption', stat: 'gain_rare_monster_mods_on_kill_ms' },
  { id: 'SpecialCorruption', stat: MODIFIED_WHILE_CORRUPTED },
] as const;

/** Whether a corruption is of one unique's own, and the item is not that one. */
export function corruptsAnother(data: SocketData, item: ItemInstance, base: CoreBase, id: string): boolean {
  const own = CORRUPTIONS_OF_ONE.find((each) => id.startsWith(each.id));

  return own !== undefined && !itemStatIds(data, item, base).includes(own.stat);
}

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

  return base.itemClass === AMULET || itemStatIds(data, item, base).includes(INSTILLABLE) || augmentStats(data, item).some(({ stat }) => stat === INSTILLABLE);
}

/** How many enchantments of each kind an item may have. */
export interface EnchantLimits {
  /** The notables it is instilled with. */
  instilled: number;
  /** A corruption's mods. */
  corruptions: number;
}

/**
 * The most enchantments an item may have: two notables where it can be instilled ({@link canBeInstilled}), or one and
 * each "additional Instilled Modifier" its mods allow; two of a corruption on a corrupted item, eight on Glimpse of Chaos,
 * which can be modified while corrupted. None of either for a base the data lacks.
 *
 * @throws as {@link canBeInstilled} does.
 */
export function enchantLimits(data: SocketData, item: ItemInstance): EnchantLimits {
  const base = itemBase(data, item);

  if (base === undefined) {
    return { instilled: 0, corruptions: 0 };
  }

  const more = modStats(data, item, base).reduce((total, { stat, value }) => total + (stat === MORE_INSTILLED ? value : 0), 0);
  const most = itemStatIds(data, item, base).includes(MODIFIED_WHILE_CORRUPTED) ? OWN_CORRUPTIONS : CORRUPTIONS;

  return { instilled: canBeInstilled(data, item) ? Math.max(INSTILLED, 1 + more) : 0, corruptions: item.corrupted === true ? most : 0 };
}
