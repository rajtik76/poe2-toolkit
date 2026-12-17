/** Self-contained unit tests: the paper doll built from a small in-memory source, so the suite needs no network or extract. */

import type { RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildPaperdoll, extractPaperdoll, MEASURED, paperdollArt } from '../src/index';
import type { PaperdollSource } from '../src/index';

const UI = 'Art/Textures/Interface/2D/2DArt/UIImages/InGame/';
const PANEL = `${UI}InventoryPanel/InventoryPanelUpperBackground.dds`;

const TABLES: Record<string, TableRow[]> = {
  Inventories: [{ Id: 'MainInventory1' }, { Id: 'BodyArmour1' }, { Id: 'Weapon1' }, { Id: 'Offhand1' }, { Id: 'Ring2' }, {}],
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

function source(tables = TABLES, panel: RgbaImage | null = pixel(980, 764), ring: RgbaImage | null = pixel(62, 62)): PaperdollSource {
  return {
    table: (name: string) => Promise.resolve(tables[name] ?? []),
    file: () => Promise.resolve(null),
    dds: (path: string) => Promise.resolve(path === PANEL ? panel : pixel(2, 2)),
    uiSprite: (name: string) => Promise.resolve(name === RING ? ring : null),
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
    ]);
  });

  it("gives the second weapon set the first set's places", async () => {
    const data = await buildPaperdoll(source());
    const [weapon1, weapon2] = ['Weapon1', 'Weapon2'].map((id) => data.slots.find((slot) => slot.id === id)!);

    expect(weapon1).toMatchObject({ weaponSet: 1, inventoryType: 'Weapon' });
    expect(weapon2).toEqual({ ...weapon1, id: 'Weapon2', weaponSet: 2 });
    expect(data.slots.find((slot) => slot.id === 'Offhand2')).toMatchObject({ inventoryType: 'Offhand', weaponSet: 2 });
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
    expect(slot('ManaFlask')).toMatchObject({ itemClasses: ['ManaFlask'], x: 640, y: 582 });
    expect(['Charm1', 'Charm2', 'Charm3'].map((id) => [slot(id).x, slot(id).y, slot(id).itemClasses])).toEqual([
      [367, 618, ['UtilityFlask']],
      [445, 618, ['UtilityFlask']],
      [523, 618, ['UtilityFlask']],
    ]);
    expect(slot('Charm1').locked?.image).toBe(`${UI}InventoryPanel/InventoryPanelCharmBlocker.dds`);
    expect(data.pieces.map(({ id, x, y, width, height }) => [id, x, y, width, height])).toEqual([
      ['LifeFlask', 232, 577, 128, 176],
      ['ManaFlask', 619, 577, 128, 176],
      ['Charms', 361, 613, 256, 96],
    ]);
    expect(data.pieces[0]!.image4k).toBe(`${UI}InventoryPanel/4K/InventoryPanelPotionLifeLeft.dds`);
  });

  it('places the weapon set tabs over both weapon slots and the small slots of the other set beside them', async () => {
    const data = await buildPaperdoll(source());

    expect(data.weaponSetTabs.map(({ set, side, x, y }) => [set, side, x, y])).toEqual([
      [1, 'weapon', 131, 48],
      [2, 'weapon', 179, 48],
      [1, 'offhand', 743, 48],
      [2, 'offhand', 790, 48],
    ]);
    expect(data.weaponSetTabs[1]).toMatchObject({
      active: { image: `${UI}InventoryPanel/InventoryPanelWeaponSwap2Active.dds` },
      inactive: { image4k: `${UI}InventoryPanel/4K/InventoryPanelWeaponSwap2Inactive.dds` },
    });
    expect(data.otherSetSlots).toEqual([
      { side: 'weapon', x: 8, y: 73, width: 84, height: 140, image: `${UI}InventoryPanelWeaponSwapMini.dds`, image4k: `${UI}4K/InventoryPanelWeaponSwapMini.dds`, source: 'measured' },
      { side: 'offhand', x: 867, y: 73, width: 84, height: 140, image: `${UI}InventoryPanelWeaponSwapMini.dds`, image4k: `${UI}4K/InventoryPanelWeaponSwapMini.dds`, source: 'measured' },
    ]);
  });

  it("places a row of sockets on an item's art: the ring at its sprite's size, a cell apart", async () => {
    const data = await buildPaperdoll(source());

    expect(data.sockets).toEqual({ ring: RING, width: 62, height: 62, pitch: 78, offset: { x: -2, y: -5 }, source: 'measured' });
  });

  it('fails without the panel art, the socket art or a cell size', async () => {
    await expect(buildPaperdoll(source(TABLES, null))).rejects.toThrow('the panel art is not in the patch');
    await expect(buildPaperdoll(source(TABLES, pixel(980, 764), null))).rejects.toThrow(`the socket art is not in the patch: ${RING}`);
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

    // The panel, three frames, the charm lock, four tab images and the small slot: ten, each in two sizes.
    expect(art).toHaveLength(20);
    expect(new Set(art).size).toBe(20);

    const bundle = await extractPaperdoll(source());

    expect(bundle.data).toEqual(data);
    // And the socket ring's sprite.
    expect(Object.keys(bundle.icons.icons)).toHaveLength(21);
    expect(bundle.icons.icons[PANEL.replace(/\.dds$/, '.png')]).toBeDefined();
    expect(bundle.icons.icons[`${RING}.png`]).toBeDefined();
  });
});
