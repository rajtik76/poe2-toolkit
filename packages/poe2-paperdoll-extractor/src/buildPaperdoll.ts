/**
 * The equipment panel, the paper doll: where each slot sits and what is drawn there. The ten equipment slots come from
 * `ItemBoxPaperDollInventoryLayout`; the flasks, the charms, the weapon set tabs and the small slots of the other weapon
 * set are in no table or file of the game and are placed by measurement (see {@link MEASURED}).
 *
 * Every box is in the panel art's pixels, which are the game's reference pixels: its UI is laid out for a 1600 px high
 * screen and scaled by screen height / 1600. The panel is its art, `width` x `height`.
 */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';

/** What the build reads: the layout tables, the panel art's size and the socket's. */
export type PaperdollSource = GgpkSource & Pick<GgpkImageSource, 'dds' | 'uiSprite'>;

/** A place on the panel, in reference pixels from its top left. */
export interface PaperdollBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A piece of the game's art: its DDS path, and its 4K variant's for a screen above 1600 px. */
export interface PaperdollArt {
  image: string;
  image4k: string;
}

/** Where a value comes from: the game's data, or a measurement of the game's panel where no data places it. */
export type PaperdollOrigin = 'data' | 'measured';

/** Where an item goes. */
export interface PaperdollSlot extends PaperdollBox {
  /**
   * The slot: its `Inventories.Id` for an equipment slot (`Helm1`, `Weapon1`, `Weapon2` the second weapon set's),
   * `LifeFlask`, `ManaFlask` and `Charm1` to `Charm3` for the belt's.
   */
  id: string;
  /** The items it takes, by item-extractor's `inventoryType`: `Weapon`, `Offhand`, `Helm`, `Ring`, `Flask`. */
  inventoryType: string;
  /** Narrower than `inventoryType` where the slot takes some of its items only, by item-extractor's `itemClass`. */
  itemClasses?: string[];
  /** Its size in cells of {@link PaperdollData.cell}. */
  cells: { width: number; height: number };
  /** The weapon set of a weapon slot: 1, or 2 for the set the panel swaps to. */
  weaponSet?: 1 | 2;
  /** Drawn over an empty charm slot the belt does not open. */
  locked?: PaperdollArt;
  source: PaperdollOrigin;
}

/** Art drawn over the background, under the items: a flask's frame, the charms'. */
export interface PaperdollPiece extends PaperdollBox, PaperdollArt {
  id: string;
  source: PaperdollOrigin;
}

/** The tab over a weapon slot that swaps to a weapon set: its art while the set is shown and while it is not. */
export interface PaperdollWeaponSetTab extends PaperdollBox {
  set: 1 | 2;
  /** Over the weapon slot or over the off hand slot. */
  side: 'weapon' | 'offhand';
  active: PaperdollArt;
  inactive: PaperdollArt;
  source: PaperdollOrigin;
}

/** The small slot beside a weapon slot that shows the other weapon set's item. */
export interface PaperdollOtherSetSlot extends PaperdollBox, PaperdollArt {
  side: 'weapon' | 'offhand';
  source: PaperdollOrigin;
}

/**
 * How the game draws an item's augment sockets over its art: one row, each socket the ring sprite at its size, the row
 * centred on the art.
 */
export interface PaperdollSockets {
  /** The empty socket, drawn under every socket: a UIImages sprite name, decoded to the name plus `.png`. */
  ring: string;
  /** A socket's size: the ring sprite's. */
  width: number;
  height: number;
  /** From one socket's centre to the next one's. */
  pitch: number;
  /** Where the row's centre falls from the centre of the item's art. */
  offset: { x: number; y: number };
  source: PaperdollOrigin;
}

export interface PaperdollData {
  /** The panel's size: its art's. */
  width: number;
  height: number;
  /** An inventory cell, `ItemBoxPaperDollInventoryLayout.CellSize`. */
  cell: number;
  /** The panel's art, the equipment slots' frames drawn in. */
  background: PaperdollArt;
  slots: PaperdollSlot[];
  pieces: PaperdollPiece[];
  weaponSetTabs: PaperdollWeaponSetTab[];
  otherSetSlots: PaperdollOtherSetSlot[];
  sockets: PaperdollSockets;
}

const UI = 'Art/Textures/Interface/2D/2DArt/UIImages/InGame/';

/** A piece of art under `UI`, and its 4K variant, in a `4K` folder beside it. */
function art(path: string): PaperdollArt {
  const at = path.lastIndexOf('/') + 1;

  return { image: `${UI}${path}.dds`, image4k: `${UI}${path.slice(0, at)}4K/${path.slice(at)}.dds` };
}

/**
 * The panel's art: the PoE2 one, in `InventoryPanel/`. `InGame/4K/InventoryPanelUpperBackground` is PoE1's, five flask
 * slots in it, and `ConsoleNew/CharacterMenu/PaperdollInventoryBg` the console's.
 */
const BACKGROUND = art('InventoryPanel/InventoryPanelUpperBackground');

/**
 * What no data places, measured on the game's panel: its art matched against a screenshot of the game at 3440x1440
 * (0.9 of the reference), each piece at its least difference, to a pixel. `layoutOffset` is where the layout table's
 * coordinates fall on the art (they count from a panel origin 1 px right of and 74 px above it); the rest are boxes on
 * the art. The mana flask's is the life flask's mirrored about the panel's middle, which its frame's art matches.
 * The flasks and the charms are centred on the inside of their frame's border (`flaskInside`, `charmsInside`, found
 * in the frames' art), as the game's flasks are on the screenshot.
 * `sockets` from the sockets of a crossbow, a body armour and a helmet: the ring sprite drawn at its size, one cell from
 * one socket's centre to the next, the row's centre 2 px left of and 5 px above the art's (to a pixel of the shot).
 */
export const MEASURED = {
  layoutOffset: { x: 1, y: -74 },
  lifeFlask: { x: 232, y: 577, width: 128, height: 176 },
  manaFlask: { x: 619, y: 577, width: 128, height: 176 },
  charms: { x: 361, y: 613, width: 256, height: 96 },
  // The inside of a frame's border in its art, where the slot sits: the art has an ornament on one side and a
  // transparent margin on the other, so its middle is not the frame's. The same in both flask frames.
  flaskInside: { x: 22, y: 7, width: 76, height: 152 },
  charmsInside: { x: 7, y: 7, width: 232, height: 74 },
  tabs: { weapon: [131, 179], offhand: [743, 790], y: 48, width: 56, height: 48 },
  otherSet: { weapon: 8, offhand: 867, y: 73, width: 84, height: 140 },
  sockets: { pitch: 78, offset: { x: -2, y: -5 } },
} as const;

/**
 * The empty socket: the ring the game draws under every socket, and over which rune-extractor's `socketArt` goes. The
 * sprite is the ring's 62 px within its 72 px texture.
 */
const SOCKET_RING = 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty';

/** The flask slots: the item class each takes, the measured frame around it and the frame's art. */
const FLASKS = [
  { id: 'LifeFlask', itemClass: 'LifeFlask', frame: 'lifeFlask', image: 'InventoryPanel/InventoryPanelPotionLifeLeft' },
  { id: 'ManaFlask', itemClass: 'ManaFlask', frame: 'manaFlask', image: 'InventoryPanel/InventoryPanelPotionManaRight' },
] as const;

const CHARMS = 3;

interface InventoryRow { Id?: string }
interface LayoutRow { Inventory?: number | null; Width?: number; Height?: number; X?: number; Y?: number; CellSize?: number }

/** `Weapon1` -> `Weapon`: the inventory type of a slot, as `Inventories.Id` names it less its number. */
function inventoryTypeOf(id: string): string {
  return id.replace(/\d+$/, '');
}

/** A box of `width` x `height` cells centred in `frame`. */
function centred(frame: PaperdollBox, width: number, height: number): PaperdollBox {
  return { x: frame.x + (frame.width - width) / 2, y: frame.y + (frame.height - height) / 2, width, height };
}

/** The inside of a frame's border on the panel: `inner` is where it is in the frame's art. */
function inside(frame: PaperdollBox, inner: PaperdollBox): PaperdollBox {
  return { ...inner, x: frame.x + inner.x, y: frame.y + inner.y };
}

/** The ten equipment slots of the layout table, set 1, and the second weapon set's at set 1's places. */
function equipmentSlots(rows: LayoutRow[], Inventories: InventoryRow[], cell: number): PaperdollSlot[] {
  const slots = rows.flatMap((row): PaperdollSlot[] => {
    const id = row.Inventory != null ? Inventories[row.Inventory]?.Id : undefined;

    if (id === undefined || row.Width === undefined || row.Height === undefined || row.X === undefined || row.Y === undefined) {
      return [];
    }

    const set = /^(Weapon|Offhand)1$/.test(id) ? { weaponSet: 1 as const } : {};

    return [
      {
        id,
        inventoryType: inventoryTypeOf(id),
        x: row.X + MEASURED.layoutOffset.x,
        y: row.Y + MEASURED.layoutOffset.y,
        width: row.Width * cell,
        height: row.Height * cell,
        cells: { width: row.Width, height: row.Height },
        ...set,
        source: 'data',
      },
    ];
  });
  const first = slots.filter((slot) => slot.weaponSet === 1);

  if (first.length !== 2) {
    throw new Error(`ItemBoxPaperDollInventoryLayout has ${first.map((slot) => slot.id).join(', ') || 'no weapon slot'}, not Weapon1 and Offhand1`);
  }

  return [...slots, ...first.map((slot) => ({ ...slot, id: slot.id.replace(/1$/, '2'), weaponSet: 2 as const }))];
}

/** The two flasks and the three charms, in their frames. */
function beltSlots(cell: number): { slots: PaperdollSlot[]; pieces: PaperdollPiece[] } {
  const flasks = FLASKS.map(({ id, itemClass, frame }): PaperdollSlot => ({
    id,
    inventoryType: 'Flask',
    itemClasses: [itemClass],
    ...centred(inside(MEASURED[frame], MEASURED.flaskInside), cell, 2 * cell),
    cells: { width: 1, height: 2 },
    source: 'measured',
  }));
  const row = centred(inside(MEASURED.charms, MEASURED.charmsInside), CHARMS * cell, cell);
  const locked = art('InventoryPanel/InventoryPanelCharmBlocker');
  const charms = Array.from({ length: CHARMS }, (_, index): PaperdollSlot => ({
    id: `Charm${index + 1}`,
    inventoryType: 'Flask',
    itemClasses: ['UtilityFlask'],
    x: row.x + index * cell,
    y: row.y,
    width: cell,
    height: cell,
    cells: { width: 1, height: 1 },
    locked,
    source: 'measured',
  }));
  const pieces: PaperdollPiece[] = [
    ...FLASKS.map(({ id, frame, image }) => ({ id, ...MEASURED[frame], ...art(image), source: 'measured' as const })),
    { id: 'Charms', ...MEASURED.charms, ...art('InventoryPanel/InventoryPanelCharmSlots3x1'), source: 'measured' },
  ];

  return { slots: [...flasks, ...charms], pieces };
}

function weaponSetTabs(): PaperdollWeaponSetTab[] {
  const { y, width, height } = MEASURED.tabs;

  return (['weapon', 'offhand'] as const).flatMap((side) =>
    MEASURED.tabs[side].map((x, index) => {
      const set = (index + 1) as 1 | 2;

      return {
        set,
        side,
        x,
        y,
        width,
        height,
        active: art(`InventoryPanel/InventoryPanelWeaponSwap${set}Active`),
        inactive: art(`InventoryPanel/InventoryPanelWeaponSwap${set}Inactive`),
        source: 'measured' as const,
      };
    }),
  );
}

function otherSetSlots(): PaperdollOtherSetSlot[] {
  const { y, width, height } = MEASURED.otherSet;

  return (['weapon', 'offhand'] as const).map((side) => ({
    side,
    x: MEASURED.otherSet[side],
    y,
    width,
    height,
    ...art('InventoryPanelWeaponSwapMini'),
    source: 'measured' as const,
  }));
}

/** The paper doll: the layout table's slots placed on the panel's art, and what the game's panel shows beside them. */
export async function buildPaperdoll(source: PaperdollSource): Promise<PaperdollData> {
  const panel = await source.dds(BACKGROUND.image);

  if (panel === null) {
    throw new Error(`the panel art is not in the patch: ${BACKGROUND.image}`);
  }

  const Inventories = (await source.table('Inventories')) as InventoryRow[];
  const rows = (await source.table('ItemBoxPaperDollInventoryLayout')) as LayoutRow[];
  const cell = rows.find((row) => row.CellSize !== undefined)?.CellSize;

  if (cell === undefined) {
    throw new Error('ItemBoxPaperDollInventoryLayout has no slot with a cell size');
  }

  const ring = await source.uiSprite(SOCKET_RING);

  if (ring === null) {
    throw new Error(`the socket art is not in the patch: ${SOCKET_RING}`);
  }

  const belt = beltSlots(cell);

  return {
    width: panel.width,
    height: panel.height,
    cell,
    background: BACKGROUND,
    slots: [...equipmentSlots(rows, Inventories, cell), ...belt.slots],
    pieces: belt.pieces,
    weaponSetTabs: weaponSetTabs(),
    otherSetSlots: otherSetSlots(),
    sockets: { ring: SOCKET_RING, width: ring.width, height: ring.height, ...MEASURED.sockets, source: 'measured' },
  };
}

/** Every DDS the data names: what {@link buildPaperdollIcons} decodes, beside the socket ring's sprite. */
export function paperdollArt(data: PaperdollData): string[] {
  const arts: PaperdollArt[] = [
    data.background,
    ...data.pieces,
    ...data.slots.flatMap((slot) => (slot.locked ? [slot.locked] : [])),
    ...data.weaponSetTabs.flatMap((tab) => [tab.active, tab.inactive]),
    ...data.otherSetSlots,
  ];

  return [...new Set(arts.flatMap(({ image, image4k }) => [image, image4k]))];
}
