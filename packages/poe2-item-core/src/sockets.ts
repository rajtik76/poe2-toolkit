/**
 * An item's sockets and the augments in them, by the game's data: which of an augment's slots apply to an item, whether
 * it goes in a socket, and what an item's tooltip reads of them.
 */

import { qualityLimit } from './limits.js';
import type { LimitData } from './limits.js';
import type { CoreAugment, CoreBase, ItemInstance, ItemRarity, SocketProblem } from './types.js';

/** The data the functions read: the bases and the augments by name, any shape that has what item-core reads. */
export interface SocketData<A extends CoreAugment = CoreAugment> {
  items: Readonly<Record<string, CoreBase>>;
  augments: Readonly<Record<string, A>>;
}

/** The item class flag of rings, amulets and belts, which an augment goes in only where it says so. */
const JEWELLERY = 'JEWELLERY';

/** The item class flag of armour: the gear jewellery socketable as other gear takes augments as. */
const ARMOUR = 'ARMOUR';

/**
 * The slots of an augment that apply to a base, in the augment's order: those whose item classes take the base's class
 * (rune-extractor's `slotClasses`), those whose flag the class has (`slotFlags`: "Martial Weapon" a `WEAPON`, "Armour"
 * an `ARMOUR`), and one that names neither ("All Equipment"), which applies to any.
 */
export function augmentSlots(base: CoreBase, augment: CoreAugment): string[] {
  // Jewellery socketable as other gear takes augments as that gear, which is armour.
  const as = base.socketsAs ?? null;
  const itemClass = as ?? base.itemClass;
  const classFlags = as !== null ? [ARMOUR] : (base.classFlags ?? []);

  return Object.keys(augment.slotClasses).filter((slot) => {
    // A key of the record.
    const classes = augment.slotClasses[slot]!;
    const flag = augment.slotFlags[slot] ?? null;

    if (classes.length === 0 && flag === null) {
      return true;
    }

    return (itemClass !== null && classes.includes(itemClass)) || (flag !== null && classFlags.includes(flag));
  });
}

/** A new item of a base, its sockets as many as the base rolls at most, all empty. */
export function newItem(data: SocketData, base: string, rarity: ItemRarity = 'normal'): ItemInstance {
  return { base, rarity, sockets: Array.from({ length: own(data.items, base)?.maxSockets ?? 0 }, () => null) };
}

/**
 * The item with its quality kept to what it may have ({@link qualityLimit}: its base's, what corruption and its mods add),
 * none at all for an item that takes none.
 */
export function withQuality(data: LimitData, item: ItemInstance, quality: number): ItemInstance {
  const shown = Math.min(Math.max(0, quality), qualityLimit(data, item));
  const rest = { ...item };

  delete rest.quality;

  return shown > 0 ? { ...rest, quality: shown } : rest;
}

/**
 * The item with the augments of `sockets` in its sockets, by socket, each where it goes ({@link socketProblem}) and the
 * rest left empty: an item read back from a link or a store, its sockets kept to the game's rules.
 */
export function withAugments(data: SocketData, item: ItemInstance, sockets: readonly (string | null)[]): ItemInstance {
  return sockets.reduce<ItemInstance>(
    (made, name, index) => (name !== null && socketProblem(data, made, index, name) === null ? socket(data, made, index, name) : made),
    { ...item, sockets: item.sockets.map(() => null) },
  );
}

/** The item with `count` sockets: the first ones kept with what they hold, the new ones empty. */
export function withSockets(item: ItemInstance, count: number): ItemInstance {
  const sockets = Array.from({ length: Math.max(0, count) }, (_, index) => item.sockets[index] ?? null);

  return { ...item, sockets };
}

/** The entry of a name, own keys only: a name such as `constructor` must not find the prototype. */
function own<T>(record: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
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
 * Why the augment of that name does not go in the item's socket at `index`, or `null` when it does: the socket is there,
 * a socket-bound augment is not in it, a slot of the augment applies to the base, it goes in a unique, in jewellery and
 * in a corrupted or sanctified item where the item is one, and the item's other sockets leave room under its limit.
 */
export function socketProblem(data: SocketData, item: ItemInstance, index: number, name: string): SocketProblem | null {
  const base = own(data.items, item.base);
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

  if (augmentSlots(base, augment).length === 0) {
    return 'slot';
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
 * The item with the augment of that name in its socket at `index`, in place of what was there.
 * @throws When it does not go there ({@link socketProblem}), saying why.
 */
export function socket(data: SocketData, item: ItemInstance, index: number, name: string): ItemInstance {
  const problem = socketProblem(data, item, index, name);

  if (problem !== null) {
    throw new Error(`${name} does not go in socket ${index} of ${item.base}: ${problem}`);
  }

  return { ...item, sockets: item.sockets.map((content, at) => (at === index ? name : content)) };
}

/**
 * The item with its socket at `index` empty; the item itself when it has no such socket. The game takes no augment out
 * of a socket, it only puts another in its place (never in place of a socket-bound one); a planner empties one freely.
 */
export function unsocket(item: ItemInstance, index: number): ItemInstance {
  if (index < 0 || index >= item.sockets.length) {
    return item;
  }

  return { ...item, sockets: item.sockets.map((content, at) => (at === index ? null : content)) };
}

/** What an item's tooltip reads of its sockets: tooltip-core's `augments` and `augmentSlots` of an item. */
export interface SocketedAugments<A extends CoreAugment> {
  /** The augments in the item's sockets, in socket order, each as the data gives it. */
  augments: { augment: A }[];
  /** The slots of those augments that apply to the item, each once, in the order they first come. */
  augmentSlots: string[];
}

/**
 * The augments in an item's sockets and the slots of theirs that apply to it, for tooltip-core's item input
 * (`augments`, `augmentSlots`): its lines then show only the item's slots, summed. A name the data lacks is left out.
 */
export function socketedAugments<A extends CoreAugment>(data: SocketData<A>, item: ItemInstance): SocketedAugments<A> {
  const base = own(data.items, item.base);
  const augments = item.sockets.flatMap((name) => {
    const augment = name === null ? undefined : own(data.augments, name);

    return augment === undefined ? [] : [{ augment }];
  });
  const slots = base === undefined ? [] : augments.flatMap(({ augment }) => augmentSlots(base, augment));

  return { augments, augmentSlots: [...new Set(slots)] };
}
