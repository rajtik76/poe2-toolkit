/**
 * An item's jewel sockets and the jewels in them, by the game's data: how many it may have (a unique's own, those an
 * augment makes when it destroys the item's augment sockets), and which jewel goes in which.
 */

import { itemBase } from './bases.js';
import { uniqueDefinition } from './definitions.js';
import { unlocked } from './lock.js';
import { own } from './own.js';
import { augmentSlots, itemAugmentSlots } from './slots.js';
import type { SocketData } from './sockets.js';
import { itemStatIds, modStats } from './stats.js';
import type { CoreAugment, CoreBase, ItemInstance, JewelProblem } from './types.js';

/** "Destroys all Augment Sockets on the item to create a Jewel Socket": Cadigan's Epiphany's stat, its value the count. */
const CREATE_JEWEL_SOCKET = 'dummy_display_stat_rune_create_jewel_socket';

/** The item class of jewels. */
export const JEWEL = 'Jewel';

/** "You can only Socket {0} Ruby Jewel in this item" (Loreweave's, the body armour's): the jewel by its base's name, lower case. */
const ONLY_JEWEL = /^local_can_socket_x_([a-z]+)_jewels_exclude_disallowed_types$/;

/**
 * "You can only Socket Ruby Jewels in this item" (Safrin's Resolve's): a jewel base by its name, lower case. The same
 * stats name gems too ("You can only Socket Corrupted Gems"): a word no jewel base has is not about jewels.
 */
const ONLY_GEMS = /^local_can_only_socket_([a-z]+)_gems$/;

/**
 * The jewel sockets an augment makes on a base when it goes in, destroying the base's augment sockets: Cadigan's
 * Epiphany's one on gloves, by its effect's stat for a slot that applies to the base. `0` for any other augment.
 * `slots` are the ones that apply where an item's mods make them others than its base's ({@link itemAugmentSlots}).
 */
export function jewelSocketsMade(base: CoreBase, augment: CoreAugment, slots: readonly string[] = augmentSlots(base, augment)): number {
  return (augment.effectStats ?? [])
    .filter((effect) => slots.includes(effect.slot))
    .flatMap((effect) => effect.stats)
    .filter((stat) => stat.stat === CREATE_JEWEL_SOCKET)
    .reduce((total, stat) => total + stat.value, 0);
}

/**
 * The most jewel sockets the item may have: its base's own (`jewelSockets`: a Bejewelled base's one), its unique's own
 * (its definition's `jewelSockets`: Tabula Rasa's six) and those the augment that destroyed its augment sockets made
 * (`socketsDestroyedBy`: Cadigan's Epiphany's one on gloves).
 * Corruption leaves them as they are. `0` for an item without, a base the data lacks and a unique without a definition.
 */
export function jewelSocketLimit(data: SocketData, item: ItemInstance): number {
  const base = itemBase(data, item);
  const definition = item.unique === undefined ? undefined : uniqueDefinition(data, item.unique);
  const destroyer = item.socketsDestroyedBy === undefined ? undefined : own(data.augments, item.socketsDestroyedBy);
  const made = base !== undefined && destroyer !== undefined ? jewelSocketsMade(base, destroyer, itemAugmentSlots(data, item, destroyer)) : 0;

  return (base?.jewelSockets ?? 0) + (definition?.jewelSockets ?? 0) + made;
}

/** The item with `count` jewel sockets: the first ones kept with what they hold, the new ones empty; none for `0`. */
export function withJewelSockets(item: ItemInstance, count: number): ItemInstance {
  const jewels = Array.from({ length: Math.max(0, count) }, (_, index) => item.jewels?.[index] ?? null);
  const rest = { ...item };

  delete rest.jewels;

  return jewels.length > 0 ? { ...rest, jewels } : rest;
}

/**
 * The jewels the item takes, by the ids of their bases, where its mods say ("You can only Socket Ruby Jewels in this item":
 * `local_can_only_socket_ruby_gems`, Safrin's Resolve's; "You can only Socket 1 Ruby Jewel", Loreweave's
 * `local_can_socket_x_ruby_jewels_exclude_disallowed_types`); `null` where they say nothing. The game's own stat names a jewel
 * base by its name (`ruby`: Ruby), not its id, so a Time-Lost Ruby is not one.
 * @throws When the item has mods and `data.mods` is not given, and when a stat names a jewel no base of the data is.
 */
export function jewelsTaken(data: SocketData, item: ItemInstance): string[] | null {
  const base = itemBase(data, item);
  const jewels = Object.entries(data.items).filter(([, { itemClass }]) => itemClass === JEWEL);
  const taken = (base === undefined ? [] : onlyStats(data, item, base)).flatMap(({ word, strict, stat }) => {
    const named = jewels.flatMap(([id, { name }]) => (name.toLowerCase() === word ? [id] : []));

    if (named.length === 0 && strict) {
      throw new Error(`${item.unique ?? item.base} can only socket ${word} jewels (${stat}), which no jewel base of the data is`);
    }

    return named;
  });

  return taken.length === 0 ? null : [...new Set(taken)];
}

/**
 * The item's own "You can only Socket ... Jewels" stats at a value above 0, each with the word that names the jewel:
 * `strict` for a stat only jewels have, which must name a jewel base.
 */
function onlyStats(data: SocketData, item: ItemInstance, base: CoreBase): { word: string; strict: boolean; stat: string }[] {
  return itemStatIds(data, item, base).flatMap((stat) => {
    const jewel = ONLY_JEWEL.exec(stat)?.[1];
    const word = jewel ?? ONLY_GEMS.exec(stat)?.[1];

    return word === undefined || !modStats(data, item, base).some((each) => each.stat === stat && each.value > 0) ? [] : [{ word, strict: jewel !== undefined, stat }];
  });
}

/**
 * Why the jewel does not go in the item's jewel socket at `index`, or `null` when it does: the socket is there, the jewel
 * is one (its base's class `Jewel`: a Ruby, a Time-Lost Ruby), not a unique, and of the jewels the item takes where its
 * mods say which ({@link jewelsTaken}).
 */
export function jewelProblem(data: SocketData, item: ItemInstance, index: number, jewel: ItemInstance): JewelProblem | null {
  const base = itemBase(data, item);
  const jewelBase = itemBase(data, jewel);

  if (base === undefined || jewelBase === undefined) {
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

  const only = jewelsTaken(data, item);

  if (only !== null && !only.includes(jewel.base)) {
    return 'only';
  }

  return null;
}

/**
 * The item with the jewel in its jewel socket at `index`, in place of what was there. Hinekora's Lock goes, as with any
 * change of an item.
 * @throws When it does not go there ({@link jewelProblem}), saying why.
 */
export function socketJewel(data: SocketData, item: ItemInstance, index: number, jewel: ItemInstance): ItemInstance {
  const problem = jewelProblem(data, item, index, jewel);

  if (problem !== null) {
    throw new Error(`${jewel.base} does not go in jewel socket ${index} of ${item.unique ?? item.base}: ${problem}`);
  }

  return putJewel(unlocked(item), index, jewel);
}

/** The item with a jewel that goes in its jewel socket at `index` there ({@link socketJewel}), under Hinekora's Lock still: to put an item together. */
export function putJewel(item: ItemInstance, index: number, jewel: ItemInstance): ItemInstance {
  // A socket within the item's: the caller asked whether it goes there.
  return { ...item, jewels: item.jewels!.map((content, at) => (at === index ? jewel : content)) };
}

/**
 * The item with its jewel socket at `index` empty; the item itself when it has no such socket. Hinekora's Lock goes, as
 * with any change of an item.
 */
export function unsocketJewel(item: ItemInstance, index: number): ItemInstance {
  const jewels = item.jewels ?? [];

  if (index < 0 || index >= jewels.length) {
    return item;
  }

  return { ...unlocked(item), jewels: jewels.map((content, at) => (at === index ? null : content)) };
}

/**
 * The item with the jewels of `jewels` in its jewel sockets, by socket, each where it goes ({@link jewelProblem}) and the
 * rest left empty: an item read back from a link or a store, its jewel sockets as many as it has, never more than it may
 * have ({@link jewelSocketLimit}).
 */
export function withJewels(data: SocketData, item: ItemInstance, jewels: readonly (ItemInstance | null)[]): ItemInstance {
  return jewels.reduce<ItemInstance>(
    (made, jewel, index) => (jewel !== null && jewelProblem(data, made, index, jewel) === null ? putJewel(made, index, jewel) : made),
    withJewelSockets({ ...item, jewels: [] }, Math.min((item.jewels ?? []).length, jewelSocketLimit(data, item))),
  );
}
