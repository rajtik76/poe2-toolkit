/**
 * The paper doll as a scene: paperdoll-extractor's panel with a character's items in it, each item's art placed in its
 * slot, its sockets over the art, the weapon set shown in the big slots and the other in the small ones, the charm
 * slots the belt opens. Every box is in the panel's reference pixels; any view draws it by scaling them alike.
 */

import { uniqueDefinition, uniqueVariant } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';

import type {
  DollBox,
  DollItem,
  DollLayoutSlot,
  Equipment,
  OffHandRule,
  PaperdollCoreData,
  PaperdollScene,
  SceneItem,
  SceneJewelSocket,
  SceneOptions,
  SceneOtherSetSlot,
  SceneSlot,
  SceneSocket,
  SlotProblem,
  UnshownItem,
} from './types.js';

/** The stat of a belt's "Has N Charm Slots". */
const CHARM_SLOTS_STAT = 'local_charm_slots';

/** The data of an item: its base's (where it goes, its size, its mods) and its art, a unique's own. */
interface Resolved {
  base: DollItem;
  image: string | null;
}

/** The entry of a name, own keys only: a name such as `toString` must not find the prototype. */
function own<T>(record: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}

function resolve(data: PaperdollCoreData, item: ItemInstance): Resolved | null {
  const entry = own(data.items, item.base);
  // The row of the base's name the item names, in place of the base (a Two-Stone Ring of its own art).
  const base = item.baseVariant === undefined ? entry : entry?.baseVariants?.find((variant) => variant.id === item.baseVariant);
  const unique = item.unique !== undefined ? own(data.items, item.unique) : undefined;

  if (base === undefined || (item.unique !== undefined && unique === undefined)) {
    return null;
  }

  // The art an option of the unique's definition picks (Grand Spectrum's Emerald), else its own.
  const definition = unique === undefined ? undefined : uniqueDefinition(data, item.unique!);
  let variant: number | null = null;

  try {
    variant = definition === undefined ? null : uniqueVariant(definition, item.picks);
  } catch {
    // Picks its definition no longer offers: no item the scene can draw, its slot says so (`unknown`).
    return null;
  }

  const image = variant === null ? (unique ?? base).icon : (unique!.variants?.[variant]?.icon ?? unique!.icon);

  return { base, image };
}

function layoutSlot(data: PaperdollCoreData, slotId: string): DollLayoutSlot | undefined {
  return data.layout.slots.find((slot) => slot.id === slotId);
}

/**
 * A one-hand weapon class no off hand takes, beside any main hand: Path of Building's rule (`IsItemValidForSlot`), which
 * the game's data does not hold. The class has the `ONE_HAND` flag as the others do.
 */
const NO_OFF_HAND_CLASSES: readonly string[] = ['Spear'];

/** The two-handed classes Giant's Blood wields in one hand. */
const GIANTS_BLOOD_CLASSES: readonly string[] = ['Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace'];

const has = (rules: readonly OffHandRule[], rule: OffHandRule): boolean => rules.includes(rule);
const classOf = (base: DollItem): string => base.itemClass ?? '';

/**
 * Whether a slot takes a base: its `inventoryType` (and item class, for a flask or a charm), a one-hand weapon in the off
 * hand, and with Giant's Blood a two-handed sword, axe or mace there too.
 */
function fits(slot: DollLayoutSlot, base: DollItem, rules: readonly OffHandRule[]): boolean {
  if (slot.inventoryType === 'Offhand' && base.classFlags?.includes('ONE_HAND') === true && !NO_OFF_HAND_CLASSES.includes(classOf(base))) {
    return true;
  }

  if (slot.inventoryType === 'Offhand' && has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(classOf(base))) {
    return true;
  }

  return base.inventoryType === slot.inventoryType && (slot.itemClasses === undefined || slot.itemClasses.includes(base.itemClass ?? ''));
}

/**
 * Whether the slot takes the item, by the slot's `inventoryType` against the item's base's (item-extractor's, from its
 * template), the item class where the slot names some (a life flask, a charm), and a one-hand weapon (its class's
 * `ONE_HAND` flag) in an off hand slot too, but a spear; with Giant's Blood among `rules`, a two-handed sword, axe or
 * mace there too. What the main hand allows beside it (nothing beside a two-handed weapon) is `buildScene`'s. A unique
 * goes where its base goes. `false` for a slot or an item the data does not have.
 */
export function slotTakes(data: PaperdollCoreData, slotId: string, item: ItemInstance, rules: readonly OffHandRule[] = []): boolean {
  const slot = layoutSlot(data, slotId);
  const resolved = resolve(data, item);

  return slot !== undefined && resolved !== null && fits(slot, resolved.base, rules);
}

/** Whether a two-handed main hand leaves its off hand slot to anything: a bow a quiver, and what a passive lets in. */
function leavesOffHand(main: DollItem, rules: readonly OffHandRule[]): boolean {
  const kind = classOf(main);

  return (
    kind === 'Bow' ||
    (has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(kind)) ||
    (has(rules, 'lordOfTheWilds') && kind === 'Talisman') ||
    (has(rules, 'instrumentsOfPower') && kind === 'Staff')
  );
}

/** The main hands beside which no one-hand weapon goes in the off hand (Path of Building's `IsItemValidForSlot`). */
const NO_WEAPON_BESIDE: readonly string[] = ['Wand', 'Sceptre'];

/**
 * Whether an off hand may hold `off` beside a one-hand main hand or none, as Path of Building's `IsItemValidForSlot`
 * allows it: no quiver (a bow's only), and no one-hand weapon beside a wand or a sceptre.
 */
function allowedBesideOneHand(main: DollItem | null, off: DollItem): boolean {
  if (classOf(off) === 'Quiver') {
    return false;
  }

  return !(off.inventoryType === 'Weapon' && main !== null && NO_WEAPON_BESIDE.includes(classOf(main)));
}

/** Whether an off hand may hold `off` beside a two-handed main hand, as Path of Building's `CalcSetup` allows it. */
function allowedBeside(main: DollItem, off: DollItem, offItem: ItemInstance, rules: readonly OffHandRule[]): boolean {
  const [kind, other] = [classOf(main), classOf(off)];

  return (
    (kind === 'Bow' && other === 'Quiver') ||
    (has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(kind) && other !== 'Quiver') ||
    (has(rules, 'lordOfTheWilds') && kind === 'Talisman' && other === 'Sceptre' && offItem.rarity !== 'unique') ||
    (has(rules, 'instrumentsOfPower') && kind === 'Staff' && other === 'Focus') ||
    (has(rules, 'arcaneArchery') && kind === 'Bow' && other === 'Wand')
  );
}

/** The value of each roll of a mod the item has, as rolled where given, else at the top of its range. */
function charmSlotsOf(data: PaperdollCoreData, id: string, values: readonly number[] | undefined): number {
  const rolls = own(data.mods, id)?.rolls ?? [];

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
function socketBlock(data: PaperdollCoreData, item: ItemInstance): SocketBlock {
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
  data: PaperdollCoreData,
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
function sockets(data: PaperdollCoreData, art: DollBox, item: ItemInstance, scale: number): SceneSocket[] {
  const { ring } = data.layout.sockets;

  const block = socketBlock(data, item);

  return socketBoxes(data, art, scale, { count: item.sockets.length, firstRow: 0, block }, data.layout.sockets, true).map((box, index) => {
    // A socket of the item's.
    const augment = item.sockets[index]!;
    const known = augment !== null && Object.hasOwn(data.augments, augment) ? data.augments[augment] : undefined;

    return { ...box, ring, augment, art: known?.socketArtShown ?? null };
  });
}

/**
 * The item's jewel sockets over its art (Tabula Rasa's six in a block of 2 x 3), two to a row, row by row, under its
 * sockets as they sit; each the jewel socket's ring, the fill of the jewel it holds over it. None without the jewel
 * sockets' art.
 */
function jewelSockets(data: PaperdollCoreData, art: DollBox, item: ItemInstance, scale: number): SceneJewelSocket[] {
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
function placed(data: PaperdollCoreData, resolved: Resolved, item: ItemInstance, frame: DollBox): SceneItem {
  const { cell } = data.layout;
  const width = (resolved.base.width ?? 1) * cell;
  const height = (resolved.base.height ?? 1) * cell;
  const scale = Math.min(1, frame.width / width, frame.height / height);
  const art = centred(frame, width * scale, height * scale);

  return { item, image: resolved.image, ...art, sockets: sockets(data, art, item, scale), jewelSockets: jewelSockets(data, art, item, scale) };
}

/** A set's main hand weapon, where its slot takes it: what its off hand sits beside. */
interface MainHand {
  resolved: Resolved;
  item: ItemInstance;
}

function mainHand(data: PaperdollCoreData, equipment: Equipment, set: number, rules: readonly OffHandRule[]): MainHand | null {
  const slot = layoutSlot(data, `Weapon${set}`);
  const item = slot === undefined ? undefined : equipment[slot.id];
  const resolved = item === undefined ? null : resolve(data, item);

  return item !== undefined && resolved !== null && fits(slot!, resolved.base, rules) ? { resolved, item } : null;
}

/**
 * What an off hand slot shows beside its main hand: whether its item is blocked (by a two-handed weapon, or a quiver or a
 * one-hand weapon where the main hand takes none), whether the slot takes nothing at all, and a two-handed weapon's ghost.
 */
function besideMainHand(
  data: PaperdollCoreData,
  main: MainHand | null,
  off: { item: ItemInstance | undefined; resolved: Resolved | null },
  frame: DollBox,
  rules: readonly OffHandRule[],
): { blocked: boolean; slotBlocked: boolean; ghost: SceneItem | null } {
  if (main === null || main.resolved.base.twoHanded !== true) {
    const blocked = off.item !== undefined && off.resolved !== null && !allowedBesideOneHand(main?.resolved.base ?? null, off.resolved.base);

    return { blocked, slotBlocked: false, ghost: null };
  }

  const blocked = off.item !== undefined && off.resolved !== null && !allowedBeside(main.resolved.base, off.resolved.base, off.item, rules);
  const slotBlocked = !leavesOffHand(main.resolved.base, rules);
  const ghost = off.item === undefined && slotBlocked ? { ...placed(data, main.resolved, main.item, frame), sockets: [], jewelSockets: [] } : null;

  return { blocked, slotBlocked, ghost };
}

/** The slot of the set a small slot shows: the sets not shown, in their order, one a place down the column. */
function otherSetSlotId(side: 'weapon' | 'offhand', shown: number, sets: number, place: number): string {
  const others = [1, 2, 3].slice(0, sets).filter((set) => set !== shown);

  return `${side === 'weapon' ? 'Weapon' : 'Offhand'}${others[place - 1]}`;
}

/**
 * The paper doll with `equipment` in it, `weaponSet` shown. An item is drawn in its slot when the slot takes it
 * ({@link slotTakes}) and, for a charm slot, the belt opens it ({@link charmSlots}); else the slot says why
 * (`problem`). A charm slot the belt does not open carries its `locked` art.
 */
export function buildScene(data: PaperdollCoreData, equipment: Equipment, weaponSet: 1 | 2 | 3 = 1, options: SceneOptions = {}): PaperdollScene {
  const { layout } = data;
  const sets = options.weaponSets ?? 2;
  // The third set shown on a panel of two: the first.
  const shownSet = weaponSet > sets ? 1 : weaponSet;
  const rules = options.offHandRules ?? [];
  const owns = (slot: DollLayoutSlot) => !slot.unlockable || (slot.weaponSet !== undefined ? sets === 3 : options.thirdRing === true);
  const offHand = (slot: DollLayoutSlot) => slot.inventoryType === 'Offhand' && slot.weaponSet !== undefined;
  const belt = equipment['Belt1'];
  const beltSlot = layoutSlot(data, 'Belt1');
  const opened = belt !== undefined && beltSlot !== undefined && slotTakes(data, beltSlot.id, belt, rules) ? charmSlots(data, belt) : 0;
  const charms = layout.slots.filter((slot) => slot.locked !== undefined).map((slot) => slot.id);

  const slots = layout.slots
    .filter((slot) => owns(slot) && (slot.weaponSet === undefined || slot.weaponSet === shownSet))
    .map((slot): SceneSlot => {
      const { id, x, y, width, height } = slot;
      const locked = slot.locked !== undefined && charms.indexOf(id) >= opened ? slot.locked : null;
      const item = equipment[id];
      const resolved = item !== undefined ? resolve(data, item) : null;
      const beside = offHand(slot)
        ? besideMainHand(data, mainHand(data, equipment, slot.weaponSet!, rules), { item, resolved }, slot, rules)
        : { blocked: false, slotBlocked: false, ghost: null };
      const problem: SlotProblem | null =
        item === undefined
          ? null
          : resolved === null
            ? 'unknown'
            : !fits(slot, resolved.base, rules)
              ? 'slot'
              : beside.blocked
                ? 'blocked'
                : locked !== null
                  ? 'locked'
                  : null;

      return {
        id,
        x,
        y,
        width,
        height,
        frame: slot.frame ?? null,
        item: item !== undefined && resolved !== null && problem === null ? placed(data, resolved, item, slot) : null,
        locked,
        problem,
        ghost: beside.ghost,
        blocked: beside.slotBlocked,
      };
    });

  const otherSetSlots = layout.otherSetSlots
    .filter((small) => (small.sets ?? 2) === sets)
    .map(({ side, x, y, width, height, image, image4k, place, inside }): SceneOtherSetSlot => {
      const small = { side, x, y, width, height, image, image4k };
      const slot = otherSetSlotId(side, shownSet, sets, place ?? 1);
      const item = equipment[slot];
      const frame = layoutSlot(data, slot);
      const resolved = item !== undefined ? resolve(data, item) : null;
      const beside =
        frame !== undefined && offHand(frame)
          ? besideMainHand(data, mainHand(data, equipment, frame.weaponSet!, rules), { item, resolved }, inside ?? small, rules)
          : { blocked: false, slotBlocked: false, ghost: null };
      const shown = item !== undefined && resolved !== null && frame !== undefined && fits(frame, resolved.base, rules) && !beside.blocked;

      // The item in the inside of the frame, its sockets with it, as the game draws it there.
      return { ...small, slot, item: shown ? placed(data, resolved, item, inside ?? small) : null, ghost: beside.ghost, blocked: beside.slotBlocked };
    });
  const unshown = Object.entries(equipment).flatMap(([slot, item]): UnshownItem[] => {
    const known = layoutSlot(data, slot);

    return item === undefined || (known !== undefined && owns(known)) ? [] : [{ slot, item, reason: known === undefined ? 'no-slot' : 'not-unlocked' }];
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
