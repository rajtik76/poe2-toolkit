/**
 * The paper doll as a scene: paperdoll-extractor's panel with a character's items in it, each item's art placed in its
 * slot, its sockets over the art, the weapon set shown in the big slots and the other in the small ones, the charm
 * slots the belt opens. Every box is in the panel's reference pixels; any view draws it by scaling them alike.
 */

import type { ItemInstance } from '@poe2-toolkit/item-core';

import type {
  DollBox,
  DollItem,
  DollLayoutSlot,
  Equipment,
  PaperdollCoreData,
  PaperdollScene,
  SceneItem,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
  SlotProblem,
} from './types.js';

/** The stat of a belt's "Has N Charm Slots". */
const CHARM_SLOTS_STAT = 'local_charm_slots';

/** The data of an item: its base's (where it goes, its size, its mods) and its art, a unique's own. */
interface Resolved {
  base: DollItem;
  image: string | null;
}

function resolve(data: PaperdollCoreData, item: ItemInstance): Resolved | null {
  const base = data.items[item.base];
  const unique = item.unique !== undefined ? data.items[item.unique] : undefined;

  if (base === undefined || (item.unique !== undefined && unique === undefined)) {
    return null;
  }

  return { base, image: (unique ?? base).icon };
}

function layoutSlot(data: PaperdollCoreData, slotId: string): DollLayoutSlot | undefined {
  return data.layout.slots.find((slot) => slot.id === slotId);
}

/**
 * A one-hand weapon class no off hand takes, beside any main hand: Path of Building's rule (`IsItemValidForSlot`), which
 * the game's data does not hold. The class has the `ONE_HAND` flag as the others do.
 */
const NO_OFF_HAND_CLASSES: readonly string[] = ['Spear'];

/** Whether a slot takes a base: its `inventoryType` (and item class, for a flask or a charm), or a one-hand weapon in the off hand. */
function fits(slot: DollLayoutSlot, base: DollItem): boolean {
  if (slot.inventoryType === 'Offhand' && base.classFlags?.includes('ONE_HAND') === true && !NO_OFF_HAND_CLASSES.includes(base.itemClass ?? '')) {
    return true;
  }

  return base.inventoryType === slot.inventoryType && (slot.itemClasses === undefined || slot.itemClasses.includes(base.itemClass ?? ''));
}

/**
 * Whether the slot takes the item, by the slot's `inventoryType` against the item's base's (item-extractor's, from its
 * template), the item class where the slot names some (a life flask, a charm), and a one-hand weapon (its class's
 * `ONE_HAND` flag) in an off hand slot too, but a spear. Whether the main hand allows it (a wand only beside a bow, by a
 * passive) is not checked. A unique goes where its base goes. `false` for a slot or an item the data does not have.
 */
export function slotTakes(data: PaperdollCoreData, slotId: string, item: ItemInstance): boolean {
  const slot = layoutSlot(data, slotId);
  const resolved = resolve(data, item);

  return slot !== undefined && resolved !== null && fits(slot, resolved.base);
}

/** The value of each roll of a mod the item has, as rolled where given, else at the top of its range. */
function charmSlotsOf(data: PaperdollCoreData, id: string, values: readonly number[] | undefined): number {
  const rolls = data.mods[id]?.rolls ?? [];

  return rolls.reduce((sum, roll, index) => (roll.stat === CHARM_SLOTS_STAT ? sum + (values?.[index] ?? roll.max) : sum), 0);
}

/**
 * How many charm slots a belt opens: the `local_charm_slots` of its base's implicits ("Has (1-3) Charm Slots") and of its
 * explicits, as rolled in the item's `implicits` and `explicits`. An implicit without a value given counts at the top
 * of its range. `0` without a belt or for one the data does not have.
 */
export function charmSlots(data: PaperdollCoreData, belt: ItemInstance | undefined): number {
  const resolved = belt !== undefined ? resolve(data, belt) : null;

  if (belt === undefined || resolved === null) {
    return 0;
  }

  const implicits = resolved.base.implicits.reduce(
    (sum, id) => sum + charmSlotsOf(data, id, belt.implicits?.find((mod) => mod.id === id)?.values),
    0,
  );

  return (belt.explicits ?? []).reduce((sum, mod) => sum + charmSlotsOf(data, mod.id, mod.values), implicits);
}

/** A box of `width` x `height` centred in `frame`. */
function centred(frame: DollBox, width: number, height: number): DollBox {
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

/** The item's sockets in a row over its art, as the game draws them. */
function sockets(data: PaperdollCoreData, art: DollBox, item: ItemInstance, scale: number): SceneSocket[] {
  const { ring, offset } = data.layout.sockets;
  const [width, height, pitch] = [data.layout.sockets.width * scale, data.layout.sockets.height * scale, data.layout.sockets.pitch * scale];
  const middle = (item.sockets.length - 1) / 2;
  const centre = { x: art.x + art.width / 2 + offset.x * scale, y: art.y + art.height / 2 + offset.y * scale };

  return item.sockets.map((augment, index) => {
    const known = augment !== null && Object.hasOwn(data.augments, augment) ? data.augments[augment] : undefined;

    return {
      x: centre.x + (index - middle) * pitch - width / 2,
      y: centre.y - height / 2,
      width,
      height,
      ring,
      augment,
      art: known?.socketArt ?? null,
      icon: known?.icon ?? null,
    };
  });
}

/** The item's art in a box: its size in cells, at the panel's scale, centred, made smaller to fit where it does not, its sockets with it. */
function placed(data: PaperdollCoreData, resolved: Resolved, item: ItemInstance, frame: DollBox, withSockets: boolean): SceneItem {
  const { cell } = data.layout;
  const width = (resolved.base.width ?? 1) * cell;
  const height = (resolved.base.height ?? 1) * cell;
  const scale = Math.min(1, frame.width / width, frame.height / height);
  const art = centred(frame, width * scale, height * scale);

  return { item, image: resolved.image, ...art, sockets: withSockets ? sockets(data, art, item, scale) : [] };
}

/** The other weapon set's slot a small slot shows. */
function otherSetSlotId(side: 'weapon' | 'offhand', shown: 1 | 2): string {
  return `${side === 'weapon' ? 'Weapon' : 'Offhand'}${shown === 1 ? 2 : 1}`;
}

/**
 * The paper doll with `equipment` in it, `weaponSet` shown. An item is drawn in its slot when the slot takes it
 * ({@link slotTakes}) and, for a charm slot, the belt opens it ({@link charmSlots}); else the slot says why
 * (`problem`). A charm slot the belt does not open carries its `locked` art.
 */
export function buildScene(data: PaperdollCoreData, equipment: Equipment, weaponSet: 1 | 2 = 1): PaperdollScene {
  const { layout } = data;
  const belt = equipment['Belt1'];
  const beltSlot = layoutSlot(data, 'Belt1');
  const opened = belt !== undefined && beltSlot !== undefined && slotTakes(data, beltSlot.id, belt) ? charmSlots(data, belt) : 0;
  const charms = layout.slots.filter((slot) => slot.locked !== undefined).map((slot) => slot.id);

  const slots = layout.slots
    .filter((slot) => slot.weaponSet === undefined || slot.weaponSet === weaponSet)
    .map((slot): SceneSlot => {
      const { id, x, y, width, height } = slot;
      const locked = slot.locked !== undefined && charms.indexOf(id) >= opened ? slot.locked : null;
      const item = equipment[id];
      const resolved = item !== undefined ? resolve(data, item) : null;
      const problem: SlotProblem | null =
        item === undefined ? null : resolved === null ? 'unknown' : !fits(slot, resolved.base) ? 'slot' : locked !== null ? 'locked' : null;

      return {
        id,
        x,
        y,
        width,
        height,
        item: item !== undefined && resolved !== null && problem === null ? placed(data, resolved, item, slot, true) : null,
        locked,
        problem,
      };
    });

  const otherSetSlots = layout.otherSetSlots.map(({ side, x, y, width, height, image, image4k }): SceneOtherSetSlot => {
    const small = { side, x, y, width, height, image, image4k };
    const slot = otherSetSlotId(small.side, weaponSet);
    const item = equipment[slot];
    const frame = layoutSlot(data, slot);
    const resolved = item !== undefined ? resolve(data, item) : null;
    const shown = item !== undefined && resolved !== null && frame !== undefined && fits(frame, resolved.base);

    return { ...small, slot, item: shown ? placed(data, resolved, item, small, false) : null };
  });

  return {
    width: layout.width,
    height: layout.height,
    background: layout.background,
    weaponSet,
    pieces: layout.pieces,
    slots,
    tabs: layout.weaponSetTabs.map(({ set, side, x, y, width, height, active, inactive }) => ({
      set,
      side,
      x,
      y,
      width,
      height,
      active: set === weaponSet,
      art: set === weaponSet ? active : inactive,
    })),
    otherSetSlots,
  };
}
