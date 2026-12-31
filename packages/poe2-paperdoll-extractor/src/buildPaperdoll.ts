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

/**
 * Where a value comes from: the game's data, a measurement of the game's panel where no data places it, or inferred
 * from the data where neither places it and the game was not seen with it (the third ring, by the panel's symmetry).
 */
export type PaperdollOrigin = 'data' | 'measured' | 'inferred';

/** Where an item goes. */
export interface PaperdollSlot extends PaperdollBox {
  /**
   * The slot: its `Inventories.Id` for an equipment slot (`Helm1`, `Weapon1`, `Weapon2` the second weapon set's),
   * `LifeFlask`, `ManaFlask` and `Charm1` to `Charm6` for the belt's.
   */
  id: string;
  /** The items it takes, by item-extractor's `inventoryType`: `Weapon`, `Offhand`, `Helm`, `Ring`, `Flask`. */
  inventoryType: string;
  /** Narrower than `inventoryType` where the slot takes some of its items only, by item-extractor's `itemClass`. */
  itemClasses?: string[];
  /** Its size in cells of {@link PaperdollData.cell}. */
  cells: { width: number; height: number };
  /** The weapon set of a weapon slot: 1, 2 for the set the panel swaps to, 3 for the third a character may have. */
  weaponSet?: 1 | 2 | 3;
  /** Drawn over an empty charm slot the belt does not open. */
  locked?: PaperdollArt;
  /**
   * A slot a character has only once something gives it: `Ring3` (the Ritualist's Unfurled Finger), the third weapon
   * set's `Weapon3` and `Offhand3`, `Charm4` to `Charm6` ({@link PaperdollCharms}), the limbs ({@link PaperdollSlot.wornOnly}).
   * The panel shows it then (the ring with its {@link PaperdollSlot.frame}, which its art does not have).
   */
  unlockable?: true;
  /** A limb's slot: nothing opens it, the game draws it only while an item is in it. */
  wornOnly?: true;
  /** What the slot shows for any item in it, in place of the item's own art: a limb's golden hand or foot. */
  itemArt?: PaperdollArt;
  /** Its place while the other slot of its `inventoryType` is not shown: one limb of two sits in their middle. */
  alone?: PaperdollBox;
  /** The slot's own frame, drawn under its item where the panel's art has none, centred on the slot. */
  frame?: PaperdollBox & PaperdollArt;
  source: PaperdollOrigin;
}

/** Art drawn over the background, under the items: a flask's frame, the charms'. */
export interface PaperdollPiece extends PaperdollBox, PaperdollArt {
  id: string;
  source: PaperdollOrigin;
}

/**
 * The charm slots past the third: how many there can be, what adds them, and the frame of two rows the panel changes to.
 * An app that does not use paperdoll-core has the rule here.
 */
export interface PaperdollCharms {
  /** The most charm slots a character can have: what the large frame holds. */
  cap: number;
  /** The stats that add charm slots, by mod-extractor's names: a belt's own (`belt`), and any item's, augment's or passive's (`any`). */
  stats: { belt: string[]; any: string[] };
  /** The number of charm slots from which the panel shows the large frame: one more than the frame of one row holds. */
  largeFrom: number;
  /** The frame of two rows, drawn in place of the piece `Charms`, and the place of each charm slot in it. */
  largeFrame: PaperdollBox & PaperdollArt & { slots: Record<string, PaperdollBox> };
  /** `inferred`: the frame was measured, when the game changes to it was not seen. */
  source: PaperdollOrigin;
}

/** The tab over a weapon slot that swaps to a weapon set: its art while the set is shown and while it is not. */
export interface PaperdollWeaponSetTab extends PaperdollBox {
  set: 1 | 2 | 3;
  /** The panel it is on: the one of two weapon sets, or of three, whose tabs sit apart from the two's. */
  sets: 2 | 3;
  /** Over the weapon slot or over the off hand slot. */
  side: 'weapon' | 'offhand';
  active: PaperdollArt;
  inactive: PaperdollArt;
  source: PaperdollOrigin;
}

/**
 * A small slot beside a weapon slot that shows another weapon set's item: one a side on the panel of two weapon sets,
 * two under each other on the panel of three.
 */
export interface PaperdollOtherSetSlot extends PaperdollBox, PaperdollArt {
  side: 'weapon' | 'offhand';
  /** The panel it is on: of two weapon sets, or of three. */
  sets: 2 | 3;
  /** Its place in the column: 1 the top, 2 the one under it (the panel of three); the other sets show in their order. */
  place: 1 | 2;
  /** The inside of its frame, where the item is drawn: the art has a transparent margin round the frame. */
  inside: PaperdollBox;
  source: PaperdollOrigin;
}

/**
 * How the game draws an item's augment sockets over its art: two to a row, each socket the ring sprite at its size, the
 * sockets centred on the art.
 */
export interface PaperdollSockets {
  /** The empty socket, drawn under every socket: a UIImages sprite name, decoded to the name plus `.png`. */
  ring: string;
  /** A socket's size: the ring sprite's. */
  width: number;
  height: number;
  /** From one socket's centre to the next one's, across a row and down to the next row. */
  pitch: number;
  /** Where the sockets' centre falls from the centre of the item's art. */
  offset: { x: number; y: number };
  source: PaperdollOrigin;
}

/**
 * How the game draws an item's jewel sockets (Tabula Rasa's six): the jewel socket's ring, and over it the fill of the
 * jewel it holds. They sit on the art as the augment sockets do (`sockets`' pitch and offset), two to a row.
 */
export interface PaperdollJewelSockets {
  /** The empty jewel socket, drawn under every one: a UIImages sprite name, decoded to the name plus `.png`. */
  ring: string;
  /** A socket's size: the ring sprite's. */
  width: number;
  height: number;
  /**
   * What a jewel shows over the ring, by the id of the jewel's base: a UIImages sprite name, decoded as the ring. A jewel
   * not listed (a Time-Lost one, its fill not known) shows the ring alone.
   */
  fills: Record<string, string>;
  source: PaperdollOrigin;
}

/**
 * The runes tattooed on the body ("Tattooed Runes"), which the Martial Artist's Runic Meridians gives sockets for: a
 * button on the doll opens a panel of its own beside the inventory.
 */
export interface PaperdollTattoos {
  /** The stat of the passive that gives the sockets, by tree-extractor's `statIds`: `enable_chakras`. */
  stat: string;
  /**
   * The button, on the doll: its sign, and under it the game's frame of a small button, by its state. All are UIImages
   * sprite names, decoded to the name plus `.png`.
   */
  button: PaperdollBox & PaperdollArt & { frame: { normal: PaperdollArt; hover: PaperdollArt; pressed: PaperdollArt } };
  /** The panel, its place counted from the doll's top left as every box is: left of it, level with the inventory's grid. */
  panel: PaperdollBox & PaperdollArt;
  /**
   * The sockets in the game's order (`ChakraSlots`), each on the panel's art, from its top left, which draws the empty
   * ones; a rune's art goes over it. A socket takes the runes that go in `itemClass` (item-extractor's).
   */
  sockets: (PaperdollBox & { itemClass: string })[];
  source: PaperdollOrigin;
}

export interface PaperdollData {
  /** The panel's size: its art's. */
  width: number;
  height: number;
  /**
   * The part of the panel to show: its art less the rows over its top frame, where the art keeps the corners of the
   * header the game draws over the panel ("Inventory" and its tabs), which the panel does not need.
   */
  view: PaperdollBox;
  /** An inventory cell, `ItemBoxPaperDollInventoryLayout.CellSize`. */
  cell: number;
  /** The panel's art, the equipment slots' frames drawn in. */
  background: PaperdollArt;
  slots: PaperdollSlot[];
  pieces: PaperdollPiece[];
  charms: PaperdollCharms;
  tattoos: PaperdollTattoos;
  weaponSetTabs: PaperdollWeaponSetTab[];
  otherSetSlots: PaperdollOtherSetSlot[];
  sockets: PaperdollSockets;
  jewelSockets: PaperdollJewelSockets;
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
 * the art. Each frame is matched on its border alone, where an item covers its inside.
 * The flasks and the charms are centred on the inside of their frame's border (`flaskInside`, `charmsInside`, found
 * in the frames' art), as the game's flasks are on the screenshot.
 * `largeCharms` and `limbs` from screenshots of videos, scaled down: to a pixel or two. The large frame is level with the
 * flasks', and its lines fall on the shot's. A limb's art is drawn at its size: one arm alone level with the gloves'
 * middle, two legs one over the other about the boots' middle. Two arms, and a leg alone, are placed as the other pair is.
 * `tattoos` from a screenshot scaled down, the button and the panel matched by their art (the panel's drawing at a
 * correlation of 0.96); its sockets are where the empty ones are in the panel's own art, by the socket's ring.
 * `sockets` from the sockets of a crossbow, a body armour and a helmet: the ring sprite drawn at its size, one cell from
 * one socket's centre to the next, the sockets' centre 2 px left of and 5 px above the art's (to a pixel of the shot).
 */
export const MEASURED = {
  layoutOffset: { x: 1, y: -74 },
  lifeFlask: { x: 232, y: 577, width: 128, height: 176 },
  manaFlask: { x: 617, y: 577, width: 128, height: 176 },
  charms: { x: 361, y: 616, width: 256, height: 96 },
  largeCharms: { x: 361, y: 577, width: 256, height: 176 },
  // The inside of a frame's border in its art, where the slot sits: the art has an ornament on one side and a
  // transparent margin on the other, so its middle is not the frame's. The same in both flask frames.
  flaskInside: { x: 22, y: 7, width: 76, height: 152 },
  charmsInside: { x: 7, y: 7, width: 232, height: 74 },
  largeCharmsInside: { x: 7, y: 7, width: 232, height: 152 },
  limbs: { arm: 151, leg: 758, y: [426, 486], alone: 456, size: 68 },
  tattoos: {
    button: { x: 52, y: 662, width: 62, height: 62 },
    panel: { x: -322, y: 745, width: 332, height: 448 },
    sockets: [{ x: 137, y: 69 }, { x: 96, y: 144 }, { x: 179, y: 144 }, { x: 137, y: 219 }, { x: 137, y: 294 }],
  },
  tabs: { weapon: [131, 179], offhand: [743, 790], y: 48, width: 56, height: 48 },
  // With a third weapon set the tabs sit further apart, still centred over the slot, and the small slots are two.
  tabs3: { weapon: [110, 157, 204], offhand: [721, 769, 816] },
  // The small slots: the game draws their art at its 4K texture's size (112 x 188) in the panel's pixels, larger than
  // the 1x art; the frame's inside is the 1x art's opaque box (7, 5, 63 x 121 of 84 x 140) at that size.
  otherSet: { weapon: 2, offhand: 864, y: 70, width: 112, height: 188, inside: { x: 9, y: 7, width: 84, height: 161 } },
  otherSet3: { y: [70, 233] },
  sockets: { pitch: 78, offset: { x: -2, y: -5 } },
} as const;

/**
 * The empty socket: the ring the game draws under every socket, and over which rune-extractor's `socketArt` goes. The
 * sprite is the ring's 62 px within its 72 px texture.
 */
const SOCKET_RING = 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty';

/** The empty jewel socket: its ring is 62 px within its 72 px texture too. */
const JEWEL_RING = 'Art/2DArt/UIImages/InGame/JewelSocketEmpty';

/**
 * The fill each jewel shows in a jewel socket, by its base's id. No table links them (`CustomSocketArt` names none of these
 * sprites); the four match the game's sockets on trade screenshots of Tabula Rasa (#73).
 */
const JEWEL_FILLS: Readonly<Record<string, string>> = {
  // Ruby, Emerald, Sapphire and Diamond.
  'Metadata/Items/Jewels/JewelStr': 'Art/2DArt/UIImages/InGame/JewelSocketFilledRed',
  'Metadata/Items/Jewels/JewelDex': 'Art/2DArt/UIImages/InGame/JewelSocketFilledGreen',
  'Metadata/Items/Jewels/JewelInt': 'Art/2DArt/UIImages/InGame/JewelSocketFilledBlue',
  'Metadata/Items/Jewels/JewelDiamond': 'Art/2DArt/UIImages/InGame/JewelSocketFilledDiamond',
};

/** The flask slots: the item class each takes, the measured frame around it and the frame's art. */
const FLASKS = [
  { id: 'LifeFlask', itemClass: 'LifeFlask', frame: 'lifeFlask', image: 'InventoryPanel/InventoryPanelPotionLifeLeft' },
  { id: 'ManaFlask', itemClass: 'ManaFlask', frame: 'manaFlask', image: 'InventoryPanel/InventoryPanelPotionManaRight' },
] as const;

/** The charm slots in a row of either frame, and the rows of the large one. */
const CHARMS = 3;
const CHARM_ROWS = 2;

/** The stats that add charm slots: "Has 2 Charm Slots" and "Has +1 Charm Slot" of a belt, "+1 Charm Slot" of anything. */
const CHARM_STATS = { belt: ['local_charm_slots', 'local_additional_charm_slots'], any: ['num_charm_slots'] };

/**
 * The limbs' slots, by `Inventories.Id`, and the art each shows. Which of the two pictures is the left one's no table
 * says: the first is taken for it, on top.
 */
const LIMBS = [
  { id: 'IncursionArmLeft', inventoryType: 'IncursionArm', side: 'arm', place: 0, image: 'Incursion2/ImplantTable/ImplantInventoryHand1' },
  { id: 'IncursionArmRight', inventoryType: 'IncursionArm', side: 'arm', place: 1, image: 'Incursion2/ImplantTable/ImplantInventoryHand2' },
  { id: 'IncursionLegLeft', inventoryType: 'IncursionLeg', side: 'leg', place: 0, image: 'Incursion2/ImplantTable/ImplantInventoryLeg1' },
  { id: 'IncursionLegRight', inventoryType: 'IncursionLeg', side: 'leg', place: 1, image: 'Incursion2/ImplantTable/ImplantInventoryLeg2' },
] as const;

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

  // The other sets' weapon slots at the first set's places: the panel shows one set at a time. The third is a
  // character's once something gives it.
  return [
    ...slots,
    ...first.map((slot) => ({ ...slot, id: slot.id.replace(/1$/, '2'), weaponSet: 2 as const })),
    ...first.map((slot) => ({ ...slot, id: slot.id.replace(/1$/, '3'), weaponSet: 3 as const, unlockable: true as const })),
  ];
}

/** The third ring's frame, the panel's art drawing none for it. */
const RING_FRAME = art('InventoryPanel/InventoryPanelRingSlot');

/**
 * The third ring (`Inventories` `Ring3`), which no layout row places: over the left ring as the amulet is over the right
 * one, the panel's empty place there (seen so on a screenshot of an older panel), in its own frame. None without the
 * left ring and the amulet.
 */
function thirdRing(slots: readonly PaperdollSlot[], frame: { width: number; height: number }): PaperdollSlot[] {
  const ring = slots.find((slot) => slot.id === 'Ring1');
  const amulet = slots.find((slot) => slot.id === 'Amulet1');

  if (ring === undefined || amulet === undefined) {
    return [];
  }

  const box = { x: ring.x, y: amulet.y, width: ring.width, height: ring.height };

  return [
    {
      id: 'Ring3',
      inventoryType: 'Ring',
      ...box,
      cells: ring.cells,
      unlockable: true,
      frame: { ...centred(box, frame.width, frame.height), ...RING_FRAME },
      source: 'inferred',
    },
  ];
}

/** The Transcendent limbs' slots beside the gloves and the boots; fails for one the patch's inventories do not have. */
function limbSlots(Inventories: InventoryRow[]): PaperdollSlot[] {
  const { size, y, alone } = MEASURED.limbs;

  return LIMBS.map(({ id, inventoryType, side, place, image }) => {
    if (!Inventories.some((inventory) => inventory.Id === id)) {
      throw new Error(`Inventories has no ${id}`);
    }

    const box = { x: MEASURED.limbs[side], width: size, height: size };

    return {
      id,
      inventoryType,
      ...box,
      y: y[place],
      cells: { width: 1, height: 1 },
      unlockable: true,
      wornOnly: true,
      itemArt: art(image),
      alone: { ...box, y: alone },
      source: side === 'leg' ? 'measured' : 'inferred',
    };
  });
}

/** The boxes of `rows` rows of charm slots centred in `frame`, by the slot's id. */
function charmBoxes(frame: PaperdollBox, rows: number, cell: number): Record<string, PaperdollBox> {
  const grid = centred(frame, CHARMS * cell, rows * cell);

  return Object.fromEntries(
    Array.from({ length: CHARMS * rows }, (_, index) => [
      `Charm${index + 1}`,
      { x: grid.x + (index % CHARMS) * cell, y: grid.y + Math.floor(index / CHARMS) * cell, width: cell, height: cell },
    ]),
  );
}

/** The two flasks and the charms, in their frames: three in the frame of one row, all six in the large one. */
function beltSlots(cell: number): { slots: PaperdollSlot[]; pieces: PaperdollPiece[]; charms: PaperdollCharms } {
  const flasks = FLASKS.map(({ id, itemClass, frame }): PaperdollSlot => ({
    id,
    inventoryType: 'Flask',
    itemClasses: [itemClass],
    ...centred(inside(MEASURED[frame], MEASURED.flaskInside), cell, 2 * cell),
    cells: { width: 1, height: 2 },
    source: 'measured',
  }));
  const small = charmBoxes(inside(MEASURED.charms, MEASURED.charmsInside), 1, cell);
  const large = charmBoxes(inside(MEASURED.largeCharms, MEASURED.largeCharmsInside), CHARM_ROWS, cell);
  const locked = art('InventoryPanel/InventoryPanelCharmBlocker');
  // The fourth on has its place in the large frame alone.
  const charms = Object.entries({ ...large, ...small }).map(([id, box]): PaperdollSlot => ({
    id,
    inventoryType: 'Flask',
    itemClasses: ['UtilityFlask'],
    ...box,
    cells: { width: 1, height: 1 },
    locked,
    ...(id in small ? {} : { unlockable: true as const }),
    source: 'measured',
  }));
  const pieces: PaperdollPiece[] = [
    ...FLASKS.map(({ id, frame, image }) => ({ id, ...MEASURED[frame], ...art(image), source: 'measured' as const })),
    { id: 'Charms', ...MEASURED.charms, ...art('InventoryPanel/InventoryPanelCharmSlots3x1'), source: 'measured' },
  ];

  return {
    slots: [...flasks, ...charms],
    pieces,
    charms: {
      cap: CHARMS * CHARM_ROWS,
      stats: CHARM_STATS,
      largeFrom: CHARMS + 1,
      largeFrame: { ...MEASURED.largeCharms, ...art('InventoryPanel/InventoryPanelCharmSlots3x2'), slots: large },
      source: 'inferred',
    },
  };
}

/** A UIImages sprite and its 4K variant, by name: cut to what is drawn of it, where the textures of a small one leave a margin of another part in each size. */
function sprite(folder: string, name: string): PaperdollArt {
  return { image: `Art/2DArt/UIImages/${folder}/${name}`, image4k: `Art/2DArt/UIImages/${folder}/4K/${name}` };
}

interface ChakraSlotRow { Id: number; ItemClass: number }

/** The tattooed runes' button and panel, the item class of each socket from `ChakraSlots`; fails for another number of them than the panel's art has. */
async function tattoos(source: PaperdollSource, ring: { width: number; height: number }): Promise<PaperdollTattoos> {
  const ItemClasses = (await source.table('ItemClasses')) as { Id: string }[];
  const rows = [...((await source.table('ChakraSlots')) as unknown as ChakraSlotRow[])].sort((a, b) => a.Id - b.Id);
  const { button, panel, sockets } = MEASURED.tattoos;

  if (rows.length !== sockets.length) {
    throw new Error(`ChakraSlots has ${rows.length} sockets, the panel's art ${sockets.length}`);
  }

  return {
    stat: 'enable_chakras',
    button: {
      ...button,
      ...sprite('InGame', 'MonkChakraOpenButton'),
      frame: { normal: sprite('Common', 'FourIconButtonNormal'), hover: sprite('Common', 'FourIconButtonHover'), pressed: sprite('Common', 'FourIconButtonPressed') },
    },
    panel: { ...panel, ...art('MonkChakraBG') },
    sockets: sockets.map((at, index) => ({ ...at, width: ring.width, height: ring.height, itemClass: ItemClasses[rows[index]!.ItemClass]!.Id })),
    source: 'measured',
  };
}

/** The tabs of the panel of two weapon sets, then the panel of three's. */
function weaponSetTabs(): PaperdollWeaponSetTab[] {
  const { y, width, height } = MEASURED.tabs;
  const panels = [
    { sets: 2 as const, at: { weapon: MEASURED.tabs.weapon, offhand: MEASURED.tabs.offhand } },
    { sets: 3 as const, at: MEASURED.tabs3 },
  ];

  return panels.flatMap(({ sets, at }) => (['weapon', 'offhand'] as const).flatMap((side) =>
    at[side].map((x, index) => {
      const set = (index + 1) as 1 | 2 | 3;

      return {
        set,
        sets,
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
  ));
}

/** The small slots of the panel of two weapon sets, then the panel of three's. */
function otherSetSlots(): PaperdollOtherSetSlot[] {
  const { width, height } = MEASURED.otherSet;
  const places = [
    { sets: 2 as const, place: 1 as const, y: MEASURED.otherSet.y },
    { sets: 3 as const, place: 1 as const, y: MEASURED.otherSet3.y[0] },
    { sets: 3 as const, place: 2 as const, y: MEASURED.otherSet3.y[1] },
  ];

  const { inside } = MEASURED.otherSet;

  return places.flatMap(({ sets, place, y }) => (['weapon', 'offhand'] as const).map((side) => {
    const x = MEASURED.otherSet[side];

    return {
      side,
      sets,
      place,
      x,
      y,
      width,
      height,
      inside: { x: x + inside.x, y: y + inside.y, width: inside.width, height: inside.height },
      ...art('InventoryPanelWeaponSwapMini'),
      source: 'measured' as const,
    };
  }));
}

/** The first row of the art opaque across nine tenths of its width: its top frame, under the header's corners. */
function topFrameRow(art: { width: number; height: number; rgba: Uint8Array }): number {
  for (let y = 0; y < art.height; y++) {
    let opaque = 0;

    for (let x = 0; x < art.width; x++) {
      opaque += art.rgba[(y * art.width + x) * 4 + 3]! > 128 ? 1 : 0;
    }

    if (opaque >= art.width * 0.9) {
      return y;
    }
  }

  return 0;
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

  const jewelRing = await source.uiSprite(JEWEL_RING);

  if (jewelRing === null) {
    throw new Error(`the jewel socket art is not in the patch: ${JEWEL_RING}`);
  }

  // The fills are a hand list: one the patch no longer has would show as a broken image.
  const fills = Object.values(JEWEL_FILLS);
  const missing = (await Promise.all(fills.map((fill) => source.uiSprite(fill)))).flatMap((sprite, index) => (sprite === null ? [fills[index]!] : []));

  if (missing.length > 0) {
    throw new Error(`the jewel fill art is not in the patch: ${missing.join(', ')}`);
  }

  const ringFrame = await source.dds(RING_FRAME.image);

  if (ringFrame === null) {
    throw new Error(`the ring frame's art is not in the patch: ${RING_FRAME.image}`);
  }

  const belt = beltSlots(cell);
  const equipment = equipmentSlots(rows, Inventories, cell);
  const top = topFrameRow(panel);

  return {
    width: panel.width,
    height: panel.height,
    view: { x: 0, y: top, width: panel.width, height: panel.height - top },
    cell,
    background: BACKGROUND,
    slots: [...equipment, ...thirdRing(equipment, ringFrame), ...belt.slots, ...limbSlots(Inventories)],
    pieces: belt.pieces,
    charms: belt.charms,
    tattoos: await tattoos(source, ring),
    weaponSetTabs: weaponSetTabs(),
    otherSetSlots: otherSetSlots(),
    sockets: { ring: SOCKET_RING, width: ring.width, height: ring.height, ...MEASURED.sockets, source: 'measured' },
    jewelSockets: { ring: JEWEL_RING, width: jewelRing.width, height: jewelRing.height, fills: { ...JEWEL_FILLS }, source: 'inferred' },
  };
}

/** Every sprite the data names: what {@link buildPaperdollIcons} decodes beside the DDS files. */
export function paperdollSprites({ sockets, jewelSockets, tattoos: { button } }: PaperdollData): string[] {
  const buttonArt = [button, ...Object.values(button.frame)].flatMap(({ image, image4k }) => [image, image4k]);

  return [sockets.ring, jewelSockets.ring, ...Object.values(jewelSockets.fills), ...buttonArt];
}

/** Every DDS the data names: what {@link buildPaperdollIcons} decodes, beside the socket ring's sprite. */
export function paperdollArt(data: PaperdollData): string[] {
  const arts: PaperdollArt[] = [
    data.background,
    ...data.pieces,
    data.charms.largeFrame,
    data.tattoos.panel,
    ...data.slots.flatMap((slot) => (slot.itemArt ? [slot.itemArt] : [])),
    ...data.slots.flatMap((slot) => (slot.locked ? [slot.locked] : [])),
    ...data.slots.flatMap((slot) => (slot.frame ? [slot.frame] : [])),
    ...data.weaponSetTabs.flatMap((tab) => [tab.active, tab.inactive]),
    ...data.otherSetSlots,
  ];

  return [...new Set(arts.flatMap(({ image, image4k }) => [image, image4k]))];
}
