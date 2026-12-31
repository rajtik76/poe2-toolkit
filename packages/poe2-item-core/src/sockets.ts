/**
 * An item's sockets and the augments in them, by the game's data: which of an augment's slots apply to an item, whether
 * it goes in a socket, and what an item's tooltip reads of them.
 */

import { itemBase } from './bases.js';
import { uniqueDefinition } from './definitions.js';
import { jewelSocketLimit, jewelSocketsMade, withJewelSockets } from './jewels.js';
import { qualityLimit, socketLimit } from './limits.js';
import type { LimitData } from './limits.js';
import { unlocked } from './lock.js';
import { own } from './own.js';
import { itemAugmentSlots } from './slots.js';
import { itemStatIds, modStats } from './stats.js';
import type { CoreAugment, CoreBase, CoreMod, ItemInstance, ItemRarity, SocketProblem, UniqueDefinition } from './types.js';

/** The data the functions read: the bases by name and the augments by id, any shape that has what item-core reads. */
export interface SocketData<A extends CoreAugment = CoreAugment> {
  items: Readonly<Record<string, CoreBase>>;
  augments: Readonly<Record<string, A>>;
  /** mod-extractor's mods: what an item's mods say of its sockets and the jewels it takes. */
  mods?: Readonly<Record<string, CoreMod>>;
  /** The uniques' definitions an app supplies: a unique's sockets and jewel sockets. */
  uniques?: readonly UniqueDefinition[];
}

/** The item class flag of rings, amulets and belts, which an augment goes in only where it says so. */
const JEWELLERY = 'JEWELLERY';

/**
 * "Only Soul Cores can be Socketed in this item" (Atziri's Splendour's `local_can_only_socket_soul_cores`), "...Runes":
 * the kind of augment by its type (rune-extractor's `type`), plural and in snake case. The `_gems` ones are of jewels and
 * gems.
 */
const ONLY_AUGMENT = /^local_can_only_socket_([a-z_]+)$/;

/** An augment's type as the stats name it: `Soul Core` as `soul_cores`. */
const kindOf = (type: string): string => `${type.toLowerCase().replace(/ /g, '_')}s`;

/**
 * The kinds of augment the item takes where its mods say ("Only Soul Cores can be Socketed in this item"), each as the
 * stat names it (`soul_cores`); `null` where they say nothing.
 * @throws As `itemStatIds`, when the item has mods and `data.mods` is not given.
 */
export function augmentsTaken(data: SocketData, item: ItemInstance): string[] | null {
  const base = itemBase(data, item);
  const kinds = (base === undefined ? [] : itemStatIds(data, item, base)).flatMap((stat) => {
    const kind = ONLY_AUGMENT.exec(stat)?.[1];

    return kind === undefined || kind.endsWith('_gems') || !modStats(data, item, base!).some((each) => each.stat === stat && each.value > 0) ? [] : [kind];
  });

  return kinds.length === 0 ? null : kinds;
}

/** A new item of a base, its sockets as many as the base rolls at most and its jewel sockets (a Bejewelled base's), all empty. */
export function newItem(data: SocketData, base: string, rarity: ItemRarity = 'normal'): ItemInstance {
  const entry = own(data.items, base);

  return withJewelSockets({ base, rarity, sockets: Array.from({ length: entry?.maxSockets ?? 0 }, () => null) }, entry?.jewelSockets ?? 0);
}

/**
 * The item with its quality kept to what it may have ({@link qualityLimit}: its base's, what corruption and its mods add),
 * none at all for an item that takes none. `qualityType` is the kind a Catalyst gives, a key of item-extractor's
 * `qualityTypes`; without it the item keeps its own, and an item left with no quality has none.
 */
export function withQuality(data: LimitData, item: ItemInstance, quality: number, qualityType: string | undefined = item.qualityType): ItemInstance {
  const shown = Math.min(Math.max(0, quality), qualityLimit(data, item));
  const rest = { ...item };

  delete rest.quality;
  delete rest.qualityType;

  return shown > 0 ? { ...rest, quality: shown, ...(qualityType !== undefined && { qualityType }) } : rest;
}

/**
 * The item with the augments of `sockets` in its sockets, by socket, each where it goes ({@link socketProblem}), or
 * where it went before the item was corrupted, and the rest left empty: an item read back from a link or a store, its
 * sockets kept to the game's rules.
 */
export function withAugments(data: SocketData, item: ItemInstance, sockets: readonly (string | null)[]): ItemInstance {
  return sockets.reduce<ItemInstance>(
    (made, name, index) => (name !== null && heldProblem(data, made, index, name) === null ? put(data, made, index, name) : made),
    { ...item, sockets: item.sockets.map(() => null) },
  );
}

/** The item with `count` sockets: the first ones kept with what they hold, the new ones empty. */
export function withSockets(item: ItemInstance, count: number): ItemInstance {
  const sockets = Array.from({ length: Math.max(0, count) }, (_, index) => item.sockets[index] ?? null);

  return { ...item, sockets };
}

/** Whether a limit counts a kind of augment together: a shared one that names its kind. */
function sharedId(augment: CoreAugment | undefined): string | null {
  return augment?.limit?.shared === true && augment.limit.id !== '' ? augment.limit.id : null;
}

/** How many augments the item's other sockets hold that count toward `augment`'s limit. */
function held(data: SocketData, item: ItemInstance, index: number, name: string, augment: CoreAugment): number {
  const kind = sharedId(augment);

  return item.sockets.filter((other, at) => {
    if (at === index || other === null) {
      return false;
    }

    return kind !== null ? sharedId(own(data.augments, other)) === kind : other === name;
  }).length;
}

/**
 * Why the augment of that id does not go in the item's socket at `index`, or `null` when it does: the socket is there,
 * a socket-bound augment is not in it, a slot of the augment applies to the item ({@link itemAugmentSlots}), it goes in a unique, in jewellery and
 * in a corrupted or sanctified item where the item is one, and the item's other sockets leave room under its limit.
 */
export function socketProblem(data: SocketData, item: ItemInstance, index: number, name: string): SocketProblem | null {
  const base = itemBase(data, item);
  const augment = own(data.augments, name);

  if (base === undefined || augment === undefined) {
    return 'unknown';
  }

  if (!Number.isInteger(index) || index < 0 || index >= item.sockets.length) {
    return 'no-socket';
  }

  // A socket within the item's.
  const current = item.sockets[index]!;

  if (current !== null && current !== name && own(data.augments, current)?.socketBound === true) {
    return 'socket-bound';
  }

  // Read first: it throws for an item with mods and data without them, which its slots would be read wrong by.
  const taken = augmentsTaken(data, item);

  if (itemAugmentSlots(data, item, augment).length === 0) {
    return 'slot';
  }

  if (taken !== null && !taken.includes(kindOf(augment.type ?? ''))) {
    return 'only';
  }

  if (item.rarity === 'unique' && !augment.canSocketInUniqueItems) {
    return 'unique';
  }

  if ((base.classFlags ?? []).includes(JEWELLERY) && !augment.canSocketInJewellery) {
    return 'jewellery';
  }

  if ((item.corrupted === true || item.sanctified === true) && !augment.canSocketInCorruptedSanctified) {
    return 'corrupted';
  }

  if (augment.limit !== null && held(data, item, index, name, augment) >= augment.limit.count) {
    return 'limit';
  }

  return null;
}

/**
 * Why an item a player has cannot hold the augment of that id in its socket at `index`, or `null` when it can: as
 * {@link socketProblem}, but an augment that does not go in a corrupted or a sanctified item may have gone in before,
 * and stays. Corruption adds a socket, empty: no more of those augments than the item had sockets without it.
 */
export function heldProblem(data: SocketData, item: ItemInstance, index: number, name: string): SocketProblem | null {
  const problem = socketProblem(data, item, index, name);

  if (problem !== 'corrupted') {
    return problem;
  }

  const before = { ...item };

  delete before.corrupted;
  delete before.sanctified;

  // A unique's own sockets are its definition's to say; without one, those it has, less the one corruption may have added.
  const undefinedUnique = item.unique !== undefined && uniqueDefinition(data, item.unique) === undefined;
  const had = undefinedUnique ? Math.max(socketLimit(data, before), item.sockets.length - Number(item.corrupted === true)) : socketLimit(data, before);
  const others = item.sockets.filter((other, at) => at !== index && other !== null && own(data.augments, other)?.canSocketInCorruptedSanctified === false);

  return others.length < had ? socketProblem(data, before, index, name) : 'corrupted';
}

/**
 * The item with the augment of that id in its socket at `index`, in place of what was there. An augment that destroys
 * the item's augment sockets to make jewel sockets (Cadigan's Epiphany on gloves) leaves it none, as the game destroys
 * them all, a socket-bound augment in another socket too; its jewel sockets are those it makes beside the item's own,
 * and it is kept as `socketsDestroyedBy`. Hinekora's Lock goes, as with any change of an item.
 * @throws When it does not go there ({@link socketProblem}), saying why.
 */
export function socket(data: SocketData, item: ItemInstance, index: number, name: string): ItemInstance {
  const problem = socketProblem(data, item, index, name);

  if (problem !== null) {
    throw new Error(`${name} does not go in socket ${index} of ${item.base}: ${problem}`);
  }

  return put(data, unlocked(item), index, name);
}

/** The item with an augment that goes in its socket at `index` there ({@link socket}), under Hinekora's Lock still: to put an item together. */
export function put(data: SocketData, item: ItemInstance, index: number, name: string): ItemInstance {
  // Both in the data: the caller asked whether it goes there.
  const augment = own(data.augments, name)!;

  if (jewelSocketsMade(itemBase(data, item)!, augment, itemAugmentSlots(data, item, augment)) > 0) {
    // Cadigan's Epiphany: the augment sockets go, the jewel sockets it makes come.
    const destroyed: ItemInstance = { ...item, sockets: [], socketsDestroyedBy: name };

    return withJewelSockets(destroyed, jewelSocketLimit(data, destroyed));
  }

  return { ...item, sockets: item.sockets.map((content, at) => (at === index ? name : content)) };
}

/**
 * The item with its socket at `index` empty; the item itself when it has no such socket. The game takes no augment out
 * of a socket, it only puts another in its place (never in place of a socket-bound one); a planner empties one freely.
 * Hinekora's Lock goes, as with any change of an item.
 */
export function unsocket(item: ItemInstance, index: number): ItemInstance {
  if (index < 0 || index >= item.sockets.length) {
    return item;
  }

  return { ...unlocked(item), sockets: item.sockets.map((content, at) => (at === index ? null : content)) };
}

/** What an item's tooltip reads of its sockets: tooltip-core's `augments` and `augmentSlots` of an item. */
export interface SocketedAugments<A extends CoreAugment> {
  /** The augments in the item's sockets, in socket order, each as the data gives it, with the slots of its own that apply. */
  augments: { augment: A; slots: string[] }[];
  /** The slots of those augments that apply to the item, each once, in the order they first come. */
  augmentSlots: string[];
}

/**
 * The augments in an item's sockets and the slots of theirs that apply to it, for tooltip-core's item input
 * (`augments`, `augmentSlots`): its lines then show only the item's slots, summed. A name the data lacks is left out.
 */
export function socketedAugments<A extends CoreAugment>(data: SocketData<A>, item: ItemInstance): SocketedAugments<A> {
  const augments = item.sockets.flatMap((name) => {
    const augment = name === null ? undefined : own(data.augments, name);

    return augment === undefined ? [] : [{ augment, slots: itemAugmentSlots(data, item, augment) }];
  });

  return { augments, augmentSlots: [...new Set(augments.flatMap(({ slots }) => slots))] };
}
