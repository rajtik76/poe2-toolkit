/** Self-contained unit tests: the paper doll built from a small in-memory source, so the suite needs no network or extract. */

import type { RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildPaperdoll, extractPaperdoll, MEASURED, paperdollArt } from '../src/index';
import type { PaperdollSource } from '../src/index';

const UI = 'Art/Textures/Interface/2D/2DArt/UIImages/InGame/';
const PANEL = `${UI}InventoryPanel/InventoryPanelUpperBackground.dds`;

const TABLES: Record<string, TableRow[]> = {
  Inventories: [{ Id: 'MainInventory1' }, { Id: 'BodyArmour1' }, { Id: 'Weapon1' }, { Id: 'Offhand1' }, { Id: 'Ring2' }, {}, ...['ArmLeft', 'ArmRight', 'LegLeft', 'LegRight'].map((limb) => ({ Id: `Incursion${limb}` }))],
  ItemClasses: [{ Id: 'Gloves' }, { Id: 'Boots' }, { Id: 'Body Armour' }, { Id: 'Helmet' }],
  // Not in their order.
  ChakraSlots: [{ Id: 4, ItemClass: 1 }, { Id: 0, ItemClass: 3 }, { Id: 1, ItemClass: 2 }, { Id: 2, ItemClass: 2 }, { Id: 3, ItemClass: 0 }],
  ItemBoxPaperDollInventoryLayout: [
    { Inventory: 1, Width: 2, Height: 3, X: 407, Y: 312, CellSize: 78 },
    { Inventory: 2, Width: 2, Height: 4, X: 101, Y: 156, CellSize: 78 },
    { Inventory: 3, Width: 2, Height: 4, X: 713, Y: 156, CellSize: 78 },
    { Inventory: 4, Width: 1, Height: 1, X: 599, Y: 389, CellSize: 78 },
    // A row without an inventory, one whose inventory has no id, and one without a place: left out.
    { Width: 1, Height: 1, X: 0, Y: 0 },
    { Inventory: 5, Width: 1, Height: 1, X: 0, Y: 0 },
    { Inventory: 1, Width: 1 },
  ],
};

const pixel = (width: number, height: number): RgbaImage => ({ width, height, rgba: new Uint8Array(width * height * 4) });

const RING = 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty';
const JEWEL_RING = 'Art/2DArt/UIImages/InGame/JewelSocketEmpty';
const FILLS = ['Red', 'Green', 'Blue', 'Diamond'].map((fill) => `Art/2DArt/UIImages/InGame/JewelSocketFilled${fill}`);

const RING_FRAME = `${UI}InventoryPanel/InventoryPanelRingSlot.dds`;

function source(
  tables = TABLES,
  panel: RgbaImage | null = pixel(980, 764),
  ring: RgbaImage | null = pixel(62, 62),
  ringFrame: RgbaImage | null = pixel(2, 2),
  jewelRing: RgbaImage | null = pixel(62, 62),
  fills: readonly string[] = FILLS,
): PaperdollSource {
  return {
    table: (name: string) => Promise.resolve(tables[name] ?? []),
    file: () => Promise.resolve(null),
    dds: (path: string) => Promise.resolve(path === PANEL ? panel : path === RING_FRAME ? ringFrame : pixel(2, 2)),
    // The jewels' fills the patch has decode as any sprite; another name is not in the patch.
    uiSprite: (name: string) => Promise.resolve(name === RING ? ring : name === JEWEL_RING ? jewelRing : fills.includes(name) || /MonkChakra|FourIconButton/.test(name) ? pixel(62, 62) : null),
  };
}

describe('buildPaperdoll', () => {
  it("places the layout table's slots on the panel's art, sized in cells", async () => {
    const data = await buildPaperdoll(source());

    expect([data.width, data.height, data.cell]).toEqual([980, 764, 78]);
    expect(data.background).toEqual({ image: PANEL, image4k: `${UI}InventoryPanel/4K/InventoryPanelUpperBackground.dds` });
    expect(data.slots.find((slot) => slot.id === 'BodyArmour1')).toEqual({
      id: 'BodyArmour1',
      inventoryType: 'BodyArmour',
      x: 407 + MEASURED.layoutOffset.x,
      y: 312 + MEASURED.layoutOffset.y,
      width: 156,
      height: 234,
      cells: { width: 2, height: 3 },
      source: 'data',
    });
    expect(data.slots.find((slot) => slot.id === 'Ring2')?.inventoryType).toBe('Ring');
    expect(data.slots.filter((slot) => slot.source === 'data').map((slot) => slot.id)).toEqual([
      'BodyArmour1',
      'Weapon1',
      'Offhand1',
      'Ring2',
      'Weapon2',
      'Offhand2',
      'Weapon3',
      'Offhand3',
    ]);
  });

  it("gives the second weapon set the first set's places", async () => {
    const data = await buildPaperdoll(source());
    const [weapon1, weapon2] = ['Weapon1', 'Weapon2'].map((id) => data.slots.find((slot) => slot.id === id)!);

    expect(weapon1).toMatchObject({ weaponSet: 1, inventoryType: 'Weapon' });
    expect(weapon2).toEqual({ ...weapon1, id: 'Weapon2', weaponSet: 2 });
    expect(data.slots.find((slot) => slot.id === 'Offhand2')).toMatchObject({ inventoryType: 'Offhand', weaponSet: 2 });
    // The third set's too, a character's once something gives it.
    expect(data.slots.find((slot) => slot.id === 'Weapon3')).toEqual({ ...weapon1, id: 'Weapon3', weaponSet: 3, unlockable: true });
  });

  it('puts the flasks and the charms in their measured frames, a cell each across, a charm locked under its art', async () => {
    const data = await buildPaperdoll(source());
    const slot = (id: string) => data.slots.find((entry) => entry.id === id)!;

    expect(slot('LifeFlask')).toEqual({
      id: 'LifeFlask',
      inventoryType: 'Flask',
      itemClasses: ['LifeFlask'],
      // Centred on the inside of the frame's border (22, 7, 76 x 152 in its art), not on the art.
      x: 253,
      y: 582,
      width: 78,
      height: 156,
      cells: { width: 1, height: 2 },
      source: 'measured',
    });
    expect(slot('ManaFlask')).toMatchObject({ itemClasses: ['ManaFlask'], x: 638, y: 582 });
    expect(['Charm1', 'Charm2', 'Charm3'].map((id) => [slot(id).x, slot(id).y, slot(id).itemClasses])).toEqual([
      [367, 621, ['UtilityFlask']],
      [445, 621, ['UtilityFlask']],
      [523, 621, ['UtilityFlask']],
    ]);
    expect(slot('Charm1').locked?.image).toBe(`${UI}InventoryPanel/InventoryPanelCharmBlocker.dds`);
    expect(data.pieces.map(({ id, x, y, width, height }) => [id, x, y, width, height])).toEqual([
      ['LifeFlask', 232, 577, 128, 176],
      ['ManaFlask', 617, 577, 128, 176],
      ['Charms', 361, 616, 256, 96],
    ]);
    expect(data.pieces[0]!.image4k).toBe(`${UI}InventoryPanel/4K/InventoryPanelPotionLifeLeft.dds`);
  });

  it('gives six charm slots, the fourth on in the large frame alone, and the rule of what opens them', async () => {
    const data = await buildPaperdoll(source());
    const at = (y: number) => [367, 445, 523].map((x) => ({ x, y, width: 78, height: 78 }));
    const [first, second] = [at(582), at(660)];

    expect(data.charms).toEqual({
      cap: 6,
      stats: { belt: ['local_charm_slots', 'local_additional_charm_slots'], any: ['num_charm_slots'] },
      largeFrom: 4,
      largeFrame: {
        x: 361,
        y: 577,
        width: 256,
        height: 176,
        image: `${UI}InventoryPanel/InventoryPanelCharmSlots3x2.dds`,
        image4k: `${UI}InventoryPanel/4K/InventoryPanelCharmSlots3x2.dds`,
        slots: { Charm1: first[0], Charm2: first[1], Charm3: first[2], Charm4: second[0], Charm5: second[1], Charm6: second[2] },
      },
      source: 'inferred',
    });
    expect(data.slots.filter((slot) => slot.id.startsWith('Charm')).map((slot) => [slot.id, slot.y, slot.unlockable])).toEqual([
      ['Charm1', 621, undefined],
      ['Charm2', 621, undefined],
      ['Charm3', 621, undefined],
      ['Charm4', 660, true],
      ['Charm5', 660, true],
      ['Charm6', 660, true],
    ]);
  });

  it("gives the limbs' slots beside the gloves and the boots, each with its picture and its place alone", async () => {
    const { slots } = await buildPaperdoll(source());

    expect(slots.find((slot) => slot.id === 'IncursionLegRight')).toEqual({
      id: 'IncursionLegRight',
      inventoryType: 'IncursionLeg',
      x: 758,
      y: 486,
      width: 68,
      height: 68,
      cells: { width: 1, height: 1 },
      unlockable: true,
      wornOnly: true,
      itemArt: { image: `${UI}Incursion2/ImplantTable/ImplantInventoryLeg2.dds`, image4k: `${UI}Incursion2/ImplantTable/4K/ImplantInventoryLeg2.dds` },
      alone: { x: 758, y: 456, width: 68, height: 68 },
      source: 'measured',
    });
    expect(slots.filter((slot) => slot.inventoryType === 'IncursionArm').map(({ id, x, y, source: from }) => [id, x, y, from])).toEqual([
      ['IncursionArmLeft', 151, 426, 'inferred'],
      ['IncursionArmRight', 151, 486, 'inferred'],
    ]);
    await expect(buildPaperdoll(source({ ...TABLES, Inventories: TABLES.Inventories!.slice(0, 7) }))).rejects.toThrow('Inventories has no IncursionArmRight');
  });

  it("gives the runes on the body their button, their panel and its five sockets, each the item class of the game's order", async () => {
    const { tattoos } = await buildPaperdoll(source());

    expect(tattoos).toMatchObject({
      stat: 'enable_chakras',
      button: {
        x: 52,
        y: 662,
        width: 62,
        image: 'Art/2DArt/UIImages/InGame/MonkChakraOpenButton',
        image4k: 'Art/2DArt/UIImages/InGame/4K/MonkChakraOpenButton',
        frame: { normal: { image: 'Art/2DArt/UIImages/Common/FourIconButtonNormal' }, hover: {}, pressed: { image4k: 'Art/2DArt/UIImages/Common/4K/FourIconButtonPressed' } },
      },
      panel: { x: -322, y: 745, width: 332, height: 448, image: `${UI}MonkChakraBG.dds` },
      source: 'measured',
    });
    expect(tattoos.sockets.map(({ itemClass, x, y, width }) => [itemClass, x, y, width])).toEqual([
      ['Helmet', 137, 69, 62],
      ['Body Armour', 96, 144, 62],
      ['Body Armour', 179, 144, 62],
      ['Gloves', 137, 219, 62],
      ['Boots', 137, 294, 62],
    ]);
    await expect(buildPaperdoll(source({ ...TABLES, ChakraSlots: [{ Id: 0, ItemClass: 3 }] }))).rejects.toThrow("ChakraSlots has 1 sockets, the panel's art 5");
  });

  it('places the weapon set tabs over both weapon slots and the small slots of the other set beside them', async () => {
    const data = await buildPaperdoll(source());

    expect(data.weaponSetTabs.map(({ set, sets, side, x, y }) => [set, sets, side, x, y])).toEqual([
      [1, 2, 'weapon', 131, 48],
      [2, 2, 'weapon', 179, 48],
      [1, 2, 'offhand', 743, 48],
      [2, 2, 'offhand', 790, 48],
      // The panel of three sets: its tabs further apart, still centred over the slot.
      [1, 3, 'weapon', 110, 48],
      [2, 3, 'weapon', 157, 48],
      [3, 3, 'weapon', 204, 48],
      [1, 3, 'offhand', 721, 48],
      [2, 3, 'offhand', 769, 48],
      [3, 3, 'offhand', 816, 48],
    ]);
    expect(data.weaponSetTabs[1]).toMatchObject({
      active: { image: `${UI}InventoryPanel/InventoryPanelWeaponSwap2Active.dds` },
      inactive: { image4k: `${UI}InventoryPanel/4K/InventoryPanelWeaponSwap2Inactive.dds` },
    });
    // Drawn at the 4K art's size; the item goes in the frame's inside.
    const mini = (x: number, y: number) => ({
      x,
      y,
      width: 112,
      height: 188,
      inside: { x: x + 9, y: y + 7, width: 84, height: 161 },
      image: `${UI}InventoryPanelWeaponSwapMini.dds`,
      image4k: `${UI}4K/InventoryPanelWeaponSwapMini.dds`,
      source: 'measured',
    });

    expect(data.otherSetSlots).toEqual([
      { side: 'weapon', sets: 2, place: 1, ...mini(2, 70) },
      { side: 'offhand', sets: 2, place: 1, ...mini(864, 70) },
      // The panel of three sets: two small slots a side, under each other.
      { side: 'weapon', sets: 3, place: 1, ...mini(2, 70) },
      { side: 'offhand', sets: 3, place: 1, ...mini(864, 70) },
      { side: 'weapon', sets: 3, place: 2, ...mini(2, 233) },
      { side: 'offhand', sets: 3, place: 2, ...mini(864, 233) },
    ]);
  });

  it('shows the panel from its top frame, the header corners over it left out', async () => {
    // A panel art transparent over its first two rows but a few pixels: its frame starts on the third.
    const panel = pixel(10, 6);

    panel.rgba.fill(255, 2 * 10 * 4);
    panel.rgba[3] = 255;
    expect((await buildPaperdoll(source(TABLES, panel))).view).toEqual({ x: 0, y: 2, width: 10, height: 4 });
    // An art with no opaque row: shown whole.
    expect((await buildPaperdoll(source())).view).toEqual({ x: 0, y: 0, width: 980, height: 764 });
  });

  it("places a row of sockets on an item's art: the ring at its sprite's size, a cell apart", async () => {
    const data = await buildPaperdoll(source());

    expect(data.sockets).toEqual({ ring: RING, width: 62, height: 62, pitch: 78, offset: { x: -2, y: -5 }, source: 'measured' });
  });

  it("gives the jewel sockets their ring at its sprite's size, and each jewel's fill", async () => {
    const data = await buildPaperdoll(source());

    expect(data.jewelSockets).toEqual({
      ring: JEWEL_RING,
      width: 62,
      height: 62,
      fills: {
        'Metadata/Items/Jewels/JewelStr': 'Art/2DArt/UIImages/InGame/JewelSocketFilledRed',
        'Metadata/Items/Jewels/JewelDex': 'Art/2DArt/UIImages/InGame/JewelSocketFilledGreen',
        'Metadata/Items/Jewels/JewelInt': 'Art/2DArt/UIImages/InGame/JewelSocketFilledBlue',
        'Metadata/Items/Jewels/JewelDiamond': 'Art/2DArt/UIImages/InGame/JewelSocketFilledDiamond',
      },
      source: 'inferred',
    });
  });

  it('places the third ring over the left ring, level with the amulet, in its own frame, and none without both', async () => {
    const withRings = {
      ...TABLES,
      Inventories: [...TABLES.Inventories!, { Id: 'Ring1' }, { Id: 'Amulet1' }],
      ItemBoxPaperDollInventoryLayout: [
        ...TABLES.ItemBoxPaperDollInventoryLayout!,
        { Inventory: 10, Width: 1, Height: 1, X: 293, Y: 389, CellSize: 78 },
        { Inventory: 11, Width: 1, Height: 1, X: 599, Y: 292, CellSize: 78 },
      ],
    };
    const built = await buildPaperdoll(source(withRings));
    const ring3 = built.slots.find((slot) => slot.id === 'Ring3');

    // The frame's art is 2 x 2 here: centred on the slot.
    expect(ring3).toEqual({
      id: 'Ring3',
      inventoryType: 'Ring',
      x: 294,
      y: 218,
      width: 78,
      height: 78,
      cells: { width: 1, height: 1 },
      unlockable: true,
      frame: { x: 332, y: 256, width: 2, height: 2, image: `${UI}InventoryPanel/InventoryPanelRingSlot.dds`, image4k: `${UI}InventoryPanel/4K/InventoryPanelRingSlot.dds` },
      source: 'inferred',
    });
    expect(paperdollArt(built)).toContain(`${UI}InventoryPanel/4K/InventoryPanelRingSlot.dds`);
    expect((await buildPaperdoll(source())).slots.some((slot) => slot.id === 'Ring3')).toBe(false);
  });

  it("fails without the panel art, the socket art, the jewel socket art or a jewel's fill, or a cell size", async () => {
    await expect(buildPaperdoll(source(TABLES, null))).rejects.toThrow('the panel art is not in the patch');
    await expect(buildPaperdoll(source(TABLES, pixel(980, 764), null))).rejects.toThrow(`the socket art is not in the patch: ${RING}`);
    await expect(buildPaperdoll(source(TABLES, pixel(980, 764), pixel(62, 62), null))).rejects.toThrow(`the ring frame's art is not in the patch: ${RING_FRAME}`);
    await expect(buildPaperdoll(source(TABLES, pixel(980, 764), pixel(62, 62), pixel(2, 2), null))).rejects.toThrow(`the jewel socket art is not in the patch: ${JEWEL_RING}`);
    await expect(buildPaperdoll(source(TABLES, pixel(980, 764), pixel(62, 62), pixel(2, 2), pixel(62, 62), FILLS.slice(0, 2)))).rejects.toThrow(
      `the jewel fill art is not in the patch: ${FILLS[2]}, ${FILLS[3]}`,
    );
    await expect(buildPaperdoll(source({ ...TABLES, ItemBoxPaperDollInventoryLayout: [{ Inventory: 1 }] }))).rejects.toThrow('no slot with a cell size');
  });

  it("fails when the table lacks a weapon slot, which the second set's are made from", async () => {
    const withoutOffhand = TABLES.ItemBoxPaperDollInventoryLayout!.filter((row) => row.Inventory !== 3);
    const withoutWeapons = TABLES.ItemBoxPaperDollInventoryLayout!.filter((row) => row.Inventory !== 2 && row.Inventory !== 3);

    await expect(buildPaperdoll(source({ ...TABLES, ItemBoxPaperDollInventoryLayout: withoutOffhand }))).rejects.toThrow('has Weapon1, not Weapon1 and Offhand1');
    await expect(buildPaperdoll(source({ ...TABLES, ItemBoxPaperDollInventoryLayout: withoutWeapons }))).rejects.toThrow('has no weapon slot, not Weapon1 and Offhand1');
  });
});

describe('paperdollArt and extractPaperdoll', () => {
  it('names every image once, 1x and 4K, and decodes them all', async () => {
    const data = await buildPaperdoll(source());
    const art = paperdollArt(data);

    // The panel, four frames, the charm lock, four limbs, six tab images, the small slot and the panel of the body's runes: eighteen,
    // each in two sizes.
    expect(art).toHaveLength(36);
    expect(new Set(art).size).toBe(36);

    const bundle = await extractPaperdoll(source());

    expect(bundle.data).toEqual(data);
    // And the sprites: the socket ring, the jewel socket's, the four jewels' fills, the button of the body's runes and its
    // frame's three states in two sizes each.
    expect(Object.keys(bundle.icons.icons)).toHaveLength(50);
    expect(bundle.icons.icons[PANEL.replace(/\.dds$/, '.png')]).toBeDefined();
    expect(bundle.icons.icons[`${RING}.png`]).toBeDefined();
    expect(bundle.icons.icons[`${JEWEL_RING}.png`]).toBeDefined();
    expect(bundle.icons.icons['Art/2DArt/UIImages/InGame/JewelSocketFilledRed.png']).toBeDefined();
  });
});
