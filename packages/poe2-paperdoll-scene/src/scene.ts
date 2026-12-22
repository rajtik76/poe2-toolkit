/**
 * The paper doll as a scene: paperdoll-extractor's panel with the items paperdoll-core says a character wears, each item's art placed in its
 * slot, its sockets over the art, the weapon set shown in the big slots and the other in the small ones, the charm
 * slots the belt opens. Every box is in the panel's reference pixels; any view draws it by scaling them alike.
 */

import type { ItemInstance } from '@poe2-toolkit/item-core';
import { wornEquipment } from '@poe2-toolkit/paperdoll-core';
import type { Equipment, WornItem, WornSlot } from '@poe2-toolkit/paperdoll-core';

import type {
  DollBox,
  PaperdollScene,
  PaperdollSceneData,
  SceneItem,
  SceneJewelSocket,
  SceneOptions,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
} from './types.js';

/** The entry of a name, own keys only: a name such as `toString` must not find the prototype. */
function own<T>(record: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}

/** A box of `width` x `height` centred in `frame`. */
function centred(frame: DollBox, width: number, height: number): DollBox {
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

/** How many sockets the game draws side by side: the rest go on the rows below. */
const SOCKETS_PER_ROW = 2;

/** The block an item's sockets and jewel sockets make together: its columns, and its rows, the sockets' first. */
interface SocketBlock {
  columns: number;
  rows: number;
  /** The rows the sockets take: the jewel sockets start under them. */
  socketRows: number;
}

/** The block of the item's sockets and, where the panel draws them, its jewel sockets under them. */
function socketBlock(data: PaperdollSceneData, item: ItemInstance): SocketBlock {
  const jewels = data.layout.jewelSockets === undefined ? 0 : (item.jewels ?? []).length;
  const socketRows = Math.ceil(item.sockets.length / SOCKETS_PER_ROW);

  return { columns: Math.min(Math.max(item.sockets.length, jewels), SOCKETS_PER_ROW), rows: socketRows + Math.ceil(jewels / SOCKETS_PER_ROW), socketRows };
}

/**
 * The boxes of `count` sockets of `size` over the art, two to a row from the block's row `firstRow`, the block of the
 * item's sockets and jewel sockets centred on the art (paperdoll-extractor's `sockets`: a cell apart, its centre `offset`
 * from the art's). `winding` turns every other row round, as the game draws
 * augment sockets (the third under the second, the fourth under the first).
 */
function socketBoxes(
  data: PaperdollSceneData,
  art: DollBox,
  scale: number,
  { count, firstRow, block }: { count: number; firstRow: number; block: SocketBlock },
  size: { width: number; height: number },
  winding: boolean,
): DollBox[] {
  const { offset } = data.layout.sockets;
  const [width, height, pitch] = [size.width * scale, size.height * scale, data.layout.sockets.pitch * scale];
  const middle = { column: (block.columns - 1) / 2, row: (block.rows - 1) / 2 };
  const centre = { x: art.x + art.width / 2 + offset.x * scale, y: art.y + art.height / 2 + offset.y * scale };

  return Array.from({ length: count }, (_, index) => {
    const row = firstRow + Math.floor(index / SOCKETS_PER_ROW);
    const along = index % SOCKETS_PER_ROW;
    const column = winding && row % 2 === 1 ? SOCKETS_PER_ROW - 1 - along : along;

    return { x: centre.x + (column - middle.column) * pitch - width / 2, y: centre.y + (row - middle.row) * pitch - height / 2, width, height };
  });
}

/**
 * The item's sockets over its art, as the game draws them: two to a row, the rows winding (the third under the
 * second, the fourth under the first), the block centred on the art.
 */
function sockets(data: PaperdollSceneData, art: DollBox, item: ItemInstance, scale: number): SceneSocket[] {
  const { ring } = data.layout.sockets;

  const block = socketBlock(data, item);

  return socketBoxes(data, art, scale, { count: item.sockets.length, firstRow: 0, block }, data.layout.sockets, true).map((box, index) => {
    // A socket of the item's.
    const augment = item.sockets[index]!;
    const known = augment === null ? undefined : own(data.augments, augment);

    return { ...box, ring, augment, art: known?.socketArtShown ?? null };
  });
}

/**
 * The item's jewel sockets over its art (Tabula Rasa's six in a block of 2 x 3), two to a row, row by row, under its
 * sockets as they sit; each the jewel socket's ring, the fill of the jewel it holds over it. None without the jewel
 * sockets' art.
 */
function jewelSockets(data: PaperdollSceneData, art: DollBox, item: ItemInstance, scale: number): SceneJewelSocket[] {
  const layout = data.layout.jewelSockets;
  const jewels = item.jewels ?? [];

  if (layout === undefined) {
    return [];
  }

  const block = socketBlock(data, item);

  return socketBoxes(data, art, scale, { count: jewels.length, firstRow: block.socketRows, block }, layout, false).map((box, index) => {
    // A jewel socket of the item's.
    const jewel = jewels[index]!;

    return { ...box, ring: layout.ring, jewel, art: jewel === null ? null : (own(layout.fills, jewel.base) ?? null) };
  });
}

/** The item's art in a box: its size in cells, at the panel's scale, centred, made smaller to fit where it does not, its sockets with it. */
function placed(data: PaperdollSceneData, { item, base, image }: WornItem, frame: DollBox): SceneItem {
  const { cell } = data.layout;
  const width = (base.width ?? 1) * cell;
  const height = (base.height ?? 1) * cell;
  const scale = Math.min(1, frame.width / width, frame.height / height);
  const art = centred(frame, width * scale, height * scale);

  return { item, image, ...art, sockets: sockets(data, art, item, scale), jewelSockets: jewelSockets(data, art, item, scale) };
}

/** A two-handed weapon in its empty off hand, without its sockets. */
function ghostOf(data: PaperdollSceneData, ghost: WornItem | null, frame: DollBox): SceneItem | null {
  return ghost === null ? null : { ...placed(data, ghost, frame), sockets: [], jewelSockets: [] };
}

/** The slot of the set a small slot shows: the sets not shown, in their order, one a place down the column. */
function otherSetSlotId(side: 'weapon' | 'offhand', shown: number, sets: number, place: number): string {
  const others = [1, 2, 3].slice(0, sets).filter((set) => set !== shown);

  return `${side === 'weapon' ? 'Weapon' : 'Offhand'}${others[place - 1]}`;
}

/**
 * The paper doll with `equipment` in it, `weaponSet` shown: the items paperdoll-core's `wornEquipment` says are worn, each
 * drawn in its slot. A slot whose item is not worn says why (`problem`), and a charm slot the belt does not open carries
 * its `locked` art.
 */
export function buildScene(data: PaperdollSceneData, equipment: Equipment, weaponSet: 1 | 2 | 3 = 1, options: SceneOptions = {}): PaperdollScene {
  const { layout } = data;
  const sets = options.weaponSets ?? 2;
  // The third set shown on a panel of two: the first.
  const shownSet = weaponSet > sets ? 1 : weaponSet;
  const { slots: wornSlots, unshown } = wornEquipment(data, equipment, options);
  const wornIn = new Map<string, WornSlot>(wornSlots.map((slot) => [slot.id, slot]));

  const slots = layout.slots.flatMap((slot): SceneSlot[] => {
    const { id, x, y, width, height } = slot;
    const state = wornIn.get(id);

    if (state === undefined || (state.weaponSet !== undefined && state.weaponSet !== shownSet)) {
      return [];
    }

    return [
      {
        id,
        x,
        y,
        width,
        height,
        frame: slot.frame ?? null,
        item: state.worn === null ? null : placed(data, state.worn, slot),
        locked: state.locked ? slot.locked! : null,
        problem: state.problem,
        ghost: ghostOf(data, state.ghost, slot),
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
    pieces: layout.pieces,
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
    unshown,
  };
}
