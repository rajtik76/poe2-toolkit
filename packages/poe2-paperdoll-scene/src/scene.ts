/**
 * The paper doll as a scene: paperdoll-extractor's panel with the items paperdoll-core says a character wears, each item's art placed in its
 * slot, its sockets over the art, the weapon set shown in the big slots and the other in the small ones, the charm
 * slots the belt opens. Every box is in the panel's reference pixels; any view draws it by scaling them alike.
 */

import type { ItemInstance } from '@poe2-toolkit/item-core';
import { wornEquipment, wornTattoos } from '@poe2-toolkit/paperdoll-core';
import type { Equipment, WornItem, WornSlot } from '@poe2-toolkit/paperdoll-core';

import type {
  DollBox,
  DollLayout,
  DollLayoutSlot,
  PaperdollScene,
  PaperdollSceneData,
  SceneItem,
  SceneJewelSocket,
  SceneOptions,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
  SceneTattoos,
} from './types.js';

/** The entry of a name, own keys only: a name such as `toString` must not find the prototype. */
function own<T>(record: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}

/** A box of `width` x `height` centred in `frame`. */
function centred(frame: DollBox, width: number, height: number): DollBox {
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

/**
 * How many of `count` sockets the game draws side by side on an item `width` cells wide, the rest on the rows below: two,
 * but the two of an item one cell wide (a staff) one under the other. Three on a staff go two to a row again.
 */
function socketsPerRow(count: number, width: number): number {
  return width === 1 && count === 2 ? 1 : 2;
}

/** The block an item's sockets and jewel sockets make together: its columns, and its rows, the sockets' first. */
interface SocketBlock {
  columns: number;
  rows: number;
  /** The rows the sockets take: the jewel sockets start under them. */
  socketRows: number;
  /** How many go side by side, of the sockets and of the jewel sockets. */
  perRow: { sockets: number; jewels: number };
}

/** The block, on an item `cells` wide, of its sockets and, where the panel draws them, its jewel sockets under them. */
function socketBlock(data: PaperdollSceneData, item: ItemInstance, cells: number): SocketBlock {
  const jewels = data.layout.jewelSockets === undefined ? 0 : (item.jewels ?? []).length;
  const count = item.sockets.length;
  const perRow = { sockets: socketsPerRow(count, cells), jewels: socketsPerRow(jewels, cells) };
  const socketRows = Math.ceil(count / perRow.sockets);

  return {
    columns: Math.max(Math.min(count, perRow.sockets), Math.min(jewels, perRow.jewels)),
    rows: socketRows + Math.ceil(jewels / perRow.jewels),
    socketRows,
    perRow,
  };
}

/**
 * The boxes of `count` sockets of `size` over the art, `perRow` to a row from the block's row `firstRow`, the block of the
 * item's sockets and jewel sockets centred on the art (paperdoll-extractor's `sockets`: a cell apart, its centre `offset`
 * from the art's). `winding` turns every other row round, as the game draws
 * augment sockets (the third under the second, the fourth under the first).
 */
function socketBoxes(
  data: PaperdollSceneData,
  art: DollBox,
  scale: number,
  { count, perRow, firstRow, block }: { count: number; perRow: number; firstRow: number; block: SocketBlock },
  size: { width: number; height: number },
  winding: boolean,
): DollBox[] {
  const { offset } = data.layout.sockets;
  const [width, height, pitch] = [size.width * scale, size.height * scale, data.layout.sockets.pitch * scale];
  const middle = { column: (block.columns - 1) / 2, row: (block.rows - 1) / 2 };
  const centre = { x: art.x + art.width / 2 + offset.x * scale, y: art.y + art.height / 2 + offset.y * scale };

  return Array.from({ length: count }, (_, index) => {
    const row = firstRow + Math.floor(index / perRow);
    const along = index % perRow;
    const column = winding && row % 2 === 1 ? perRow - 1 - along : along;

    return { x: centre.x + (column - middle.column) * pitch - width / 2, y: centre.y + (row - middle.row) * pitch - height / 2, width, height };
  });
}

/**
 * The item's sockets over its art, as the game draws them: two to a row, the rows winding (the third under the
 * second, the fourth under the first), the two of an item one cell wide one under the other, the block centred on the art.
 */
function sockets(data: PaperdollSceneData, art: DollBox, item: ItemInstance, scale: number, block: SocketBlock): SceneSocket[] {
  const { ring } = data.layout.sockets;

  return socketBoxes(data, art, scale, { count: item.sockets.length, perRow: block.perRow.sockets, firstRow: 0, block }, data.layout.sockets, true).map((box, index) => {
    // A socket of the item's.
    const augment = item.sockets[index]!;
    const known = augment === null ? undefined : own(data.augments, augment);

    return { ...box, ring, augment, name: known?.name ?? augment, art: known?.socketArtShown ?? null };
  });
}

/**
 * The item's jewel sockets over its art (Tabula Rasa's six in a block of 2 x 3), two to a row, row by row, under its
 * sockets as they sit; each the jewel socket's ring, the fill of the jewel it holds over it. None without the jewel
 * sockets' art.
 */
function jewelSockets(data: PaperdollSceneData, art: DollBox, item: ItemInstance, scale: number, block: SocketBlock): SceneJewelSocket[] {
  const layout = data.layout.jewelSockets;
  const jewels = item.jewels ?? [];

  if (layout === undefined) {
    return [];
  }

  return socketBoxes(data, art, scale, { count: jewels.length, perRow: block.perRow.jewels, firstRow: block.socketRows, block }, layout, false).map((box, index) => {
    // A jewel socket of the item's.
    const jewel = jewels[index]!;

    if (jewel === null) {
      return { ...box, ring: layout.ring, jewel, name: null, art: null };
    }

    const id = jewel.unique ?? jewel.base;

    return { ...box, ring: layout.ring, jewel, name: own(data.items, id)?.name ?? id, art: own(layout.fills, jewel.base) ?? null };
  });
}

/** The item's art in a box: its size in cells, at the panel's scale, centred, made smaller to fit where it does not, its sockets with it. */
function placed(data: PaperdollSceneData, { item, base, name, image }: WornItem, frame: DollBox): SceneItem {
  const { cell } = data.layout;
  const cells = base.width ?? 1;
  const width = cells * cell;
  const height = (base.height ?? 1) * cell;
  const scale = Math.min(1, frame.width / width, frame.height / height);
  const art = centred(frame, width * scale, height * scale);
  const block = socketBlock(data, item, cells);

  return { item, name, image, ...art, sockets: sockets(data, art, item, scale, block), jewelSockets: jewelSockets(data, art, item, scale, block) };
}

/** A limb in its slot, drawn by the slot's picture and not its own art, which the game leaves a stand-in; any other item as {@link placed}. */
function inSlot(data: PaperdollSceneData, worn: WornItem, slot: DollLayoutSlot, box: DollBox): SceneItem {
  const item = placed(data, worn, box);

  return slot.itemArt === undefined ? item : { ...item, ...slot.itemArt };
}

/** A two-handed weapon in its empty off hand, without its sockets. */
function ghostOf(data: PaperdollSceneData, ghost: WornItem | null, frame: DollBox): SceneItem | null {
  return ghost === null ? null : { ...placed(data, ghost, frame), sockets: [], jewelSockets: [] };
}

/** The charms' large frame, where a charm slot is shown that the small one lacks. */
function largeCharms({ slots, charms }: DollLayout, shown: ReadonlyMap<string, WornSlot>): NonNullable<DollLayout['charms']>['largeFrame'] | null {
  return charms !== undefined && slots.some((slot) => slot.locked !== undefined && slot.unlockable && shown.has(slot.id)) ? charms.largeFrame : null;
}

/** Where a slot is: a charm slot by the frame drawn, a limb's in the middle of the two while the other is not shown, else its own place. */
function placeOf(layout: DollLayout, slot: DollLayoutSlot, shown: ReadonlyMap<string, WornSlot>, large: ReturnType<typeof largeCharms>): DollBox {
  const paired = layout.slots.some((other) => other.id !== slot.id && other.inventoryType === slot.inventoryType && shown.has(other.id));
  const { x, y, width, height } = (large === null ? undefined : own(large.slots, slot.id)) ?? (slot.alone !== undefined && !paired ? slot.alone : slot);

  return { x, y, width, height };
}

/** The slot of the set a small slot shows: the sets not shown, in their order, one a place down the column. */
function otherSetSlotId(side: 'weapon' | 'offhand', shown: number, sets: number, place: number): string {
  const others = [1, 2, 3].slice(0, sets).filter((set) => set !== shown);

  return `${side === 'weapon' ? 'Weapon' : 'Offhand'}${others[place - 1]}`;
}

/** The runes on the body, for a character that has the sockets. */
function tattoosOf(data: PaperdollSceneData, { tattoos = false, tattooedRunes = [] }: SceneOptions): SceneTattoos | null {
  const layout = data.layout.tattoos;

  if (!tattoos || layout === undefined) {
    return null;
  }

  return {
    button: layout.button,
    panel: layout.panel,
    sockets: wornTattoos(data, tattooedRunes).map((worn, index) => {
      // A socket of the layout's.
      const { x, y, width, height } = layout.sockets[index]!;

      const name = worn.rune === null ? null : (own(data.augments, worn.rune)?.name ?? worn.rune);

      return { x, y, width, height, ...worn, name, art: worn.rune === null || worn.problem !== null ? null : data.augments[worn.rune]!.socketArtShown };
    }),
  };
}

/**
 * The paper doll with `equipment` in it, `weaponSet` shown: the items paperdoll-core's `wornEquipment` says are worn, each
 * drawn in its slot. A slot whose item is not worn says why (`problem`), and a charm slot the belt does not open carries
 * its `locked` art. The slots are those the game would show, or those of `options.slots`.
 */
export function buildScene(data: PaperdollSceneData, equipment: Equipment, weaponSet: 1 | 2 | 3 = 1, options: SceneOptions = {}): PaperdollScene {
  const { layout } = data;
  const sets = options.weaponSets ?? 2;
  // The third set shown on a panel of two: the first.
  const shownSet = weaponSet > sets ? 1 : weaponSet;
  const { slots: wornSlots, unshown } = wornEquipment(data, equipment, options);
  const wornIn = new Map<string, WornSlot>(wornSlots.map((slot) => [slot.id, slot]));

  const large = largeCharms(layout, wornIn);

  const slots = layout.slots.flatMap((slot): SceneSlot[] => {
    const { id } = slot;
    const state = wornIn.get(id);

    if (state === undefined || (state.weaponSet !== undefined && state.weaponSet !== shownSet)) {
      return [];
    }

    const box = placeOf(layout, slot, wornIn, large);
    const { worn } = state;

    return [
      {
        id,
        ...box,
        frame: slot.frame ?? null,
        item: worn === null ? null : inSlot(data, worn, slot, box),
        emptyArt: worn === null ? (slot.itemArt ?? null) : null,
        locked: state.locked ? (slot.locked ?? null) : null,
        closed: state.locked,
        problem: state.problem,
        ghost: ghostOf(data, state.ghost, box),
        blocked: state.blocked,
      },
    ];
  });

  const otherSetSlots = layout.otherSetSlots
    .filter((small) => (small.sets ?? 2) === sets)
    .map(({ side, x, y, width, height, image, image4k, place, inside }): SceneOtherSetSlot => {
      const small = { side, x, y, width, height, image, image4k };
      const slot = otherSetSlotId(side, shownSet, sets, place ?? 1);
      const state = wornIn.get(slot);
      // The item goes in the inside of the frame, its sockets with it, as the game draws it there.
      const frame = inside ?? small;

      return {
        ...small,
        slot,
        item: state?.worn ? placed(data, state.worn, frame) : null,
        ghost: ghostOf(data, state?.ghost ?? null, frame),
        blocked: state?.blocked ?? false,
      };
    });

  return {
    width: layout.width,
    height: layout.height,
    view: layout.view ?? { x: 0, y: 0, width: layout.width, height: layout.height },
    background: layout.background,
    weaponSet: shownSet,
    weaponSets: sets,
    pieces: large === null ? layout.pieces : layout.pieces.map((piece) => (piece.id === 'Charms' ? { id: piece.id, x: large.x, y: large.y, width: large.width, height: large.height, image: large.image, image4k: large.image4k } : piece)),
    slots,
    tabs: layout.weaponSetTabs
      .filter((tab) => (tab.sets ?? 2) === sets)
      .map(({ set, side, x, y, width, height, active, inactive }) => ({
        set,
        side,
        x,
        y,
        width,
        height,
        active: set === shownSet,
        art: set === shownSet ? active : inactive,
      })),
    otherSetSlots,
    tattoos: tattoosOf(data, options),
    // A set the panel has no tab for is drawn nowhere, asked for or not: its items are hidden too.
    unshown: [
      ...unshown,
      ...wornSlots.flatMap(({ id, weaponSet: set }) => {
        const item = equipment[id];

        return item !== undefined && set !== undefined && set > sets ? [{ slot: id, item, reason: 'not-unlocked' as const }] : [];
      }),
    ],
  };
}
