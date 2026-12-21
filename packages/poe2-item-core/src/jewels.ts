/**
 * An item's jewel sockets and the jewels in them, by the game's data: how many it may have (a unique's own, those an
 * augment makes when it destroys the item's augment sockets), and which jewel goes in which.
 */

import { own } from './own.js';
import { augmentSlots } from './slots.js';
import type { SocketData } from './sockets.js';
import type { CoreAugment, CoreBase, ItemInstance, JewelProblem } from './types.js';

/** "Destroys all Augment Sockets on the item to create a Jewel Socket": Cadigan's Epiphany's stat, its value the count. */
const CREATE_JEWEL_SOCKET = 'dummy_display_stat_rune_create_jewel_socket';

/** The item class of jewels. */
const JEWEL = 'Jewel';

/**
 * The jewel sockets an augment makes on a base when it goes in, destroying the base's augment sockets: Cadigan's
 * Epiphany's one on gloves, by its effect's stat for a slot that applies to the base. `0` for any other augment.
 */
export function jewelSocketsMade(base: CoreBase, augment: CoreAugment): number {
  const slots = augmentSlots(base, augment);

  return (augment.effectStats ?? [])
    .filter((effect) => slots.includes(effect.slot))
    .flatMap((effect) => effect.stats)
    .filter((stat) => stat.stat === CREATE_JEWEL_SOCKET)
    .reduce((total, stat) => total + stat.value, 0);
}

/**
 * The most jewel sockets the item may have: its unique's own (item-extractor's `jewelSockets`: Tabula Rasa's six) and
 * those the augment that destroyed its augment sockets made (`socketsDestroyedBy`: Cadigan's Epiphany's one on gloves).
 * Corruption leaves them as they are. `0` for an item without, and for a base or a unique the data lacks.
 */
export function jewelSocketLimit(data: SocketData, item: ItemInstance): number {
  const base = own(data.items, item.base);
  const unique = item.unique === undefined ? undefined : own(data.items, item.unique);
  const destroyer = item.socketsDestroyedBy === undefined ? undefined : own(data.augments, item.socketsDestroyedBy);
  const made = base !== undefined && destroyer !== undefined ? jewelSocketsMade(base, destroyer) : 0;

  return (unique?.jewelSockets?.count ?? 0) + made;
}

/** The item with `count` jewel sockets: the first ones kept with what they hold, the new ones empty; none for `0`. */
export function withJewelSockets(item: ItemInstance, count: number): ItemInstance {
  const jewels = Array.from({ length: Math.max(0, count) }, (_, index) => item.jewels?.[index] ?? null);
  const rest = { ...item };

  delete rest.jewels;

  return jewels.length > 0 ? { ...rest, jewels } : rest;
}

/**
 * Why the jewel does not go in the item's jewel socket at `index`, or `null` when it does: the socket is there, the jewel
 * is one (its base's class `Jewel`: a Ruby, a Time-Lost Ruby), not a unique, and of the jewels the item takes where its
 * unique says which ("You can only Socket Ruby Jewels in this item").
 */
export function jewelProblem(data: SocketData, item: ItemInstance, index: number, jewel: ItemInstance): JewelProblem | null {
  const base = own(data.items, item.base);
  const unique = item.unique === undefined ? undefined : own(data.items, item.unique);
  const jewelBase = own(data.items, jewel.base);

  if (base === undefined || jewelBase === undefined || (item.unique !== undefined && unique === undefined)) {
    return 'unknown';
  }

  if (!Number.isInteger(index) || index < 0 || index >= (item.jewels ?? []).length) {
    return 'no-socket';
  }

  if (jewelBase.itemClass !== JEWEL) {
    return 'not-jewel';
  }

  if (jewel.rarity === 'unique') {
    return 'unique';
  }

  const only = unique?.jewelSockets?.only ?? null;

  if (only !== null && !only.includes(jewel.base)) {
    return 'only';
  }

  return null;
}

/**
 * The item with the jewel in its jewel socket at `index`, in place of what was there.
 * @throws When it does not go there ({@link jewelProblem}), saying why.
 */
export function socketJewel(data: SocketData, item: ItemInstance, index: number, jewel: ItemInstance): ItemInstance {
  const problem = jewelProblem(data, item, index, jewel);

  if (problem !== null) {
    throw new Error(`${jewel.base} does not go in jewel socket ${index} of ${item.unique ?? item.base}: ${problem}`);
  }

  // A socket within the item's: jewelProblem found it.
  return { ...item, jewels: item.jewels!.map((content, at) => (at === index ? jewel : content)) };
}

/** The item with its jewel socket at `index` empty; the item itself when it has no such socket. */
export function unsocketJewel(item: ItemInstance, index: number): ItemInstance {
  const jewels = item.jewels ?? [];

  if (index < 0 || index >= jewels.length) {
    return item;
  }

  return { ...item, jewels: jewels.map((content, at) => (at === index ? null : content)) };
}

/**
 * The item with the jewels of `jewels` in its jewel sockets, by socket, each where it goes ({@link jewelProblem}) and the
 * rest left empty: an item read back from a link or a store, its jewel sockets kept to the game's rules.
 */
export function withJewels(data: SocketData, item: ItemInstance, jewels: readonly (ItemInstance | null)[]): ItemInstance {
  return jewels.reduce<ItemInstance>(
    (made, jewel, index) => (jewel !== null && jewelProblem(data, made, index, jewel) === null ? socketJewel(data, made, index, jewel) : made),
    withJewelSockets({ ...item, jewels: [] }, (item.jewels ?? []).length),
  );
}
