/** Characterization test: the paper doll rebuilt from a real GGPK extract reproduces the golden `paperdoll.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildPaperdoll } from '../src/buildPaperdoll';
import type { PaperdollData } from '../src/buildPaperdoll';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = join(process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data'), 'paperdoll.json');
const TABLES_DIR = join(EXTRACT, 'tables/English');

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'ItemBoxPaperDollInventoryLayout.json')) && existsSync(GOLDEN);
}

describe.skipIf(!available())('the paper doll against the golden', () => {
  let built: PaperdollData;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };

    built = await buildPaperdoll(await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') }));
  });

  it('reproduces it exactly, the jewel sockets, the charm slots past the third, the limbs and the runes on the body newer than the golden', () => {
    // Both sides lose them, so golden data from before them and from a release that has them compare the same.
    const older = (data: PaperdollData): Partial<PaperdollData> => {
      const rest: Partial<PaperdollData> = { ...data };

      delete rest.jewelSockets;
      delete rest.charms;
      delete rest.tattoos;

      return { ...rest, slots: data.slots.filter(({ id }) => !/^(Charm[4-6]|Incursion)/.test(id)) };
    };

    expect(older(built)).toEqual(older(JSON.parse(readFileSync(GOLDEN, 'utf8')) as PaperdollData));
  });

  it('gives the sockets on the body in the order the game has them', () => {
    expect(built.tattoos.sockets.map(({ itemClass }) => itemClass)).toEqual(['Helmet', 'Body Armour', 'Body Armour', 'Gloves', 'Boots']);
  });

  it("draws the jewel sockets with the game's jewel socket sprite, at its size", () => {
    expect(built.jewelSockets).toMatchObject({ ring: 'Art/2DArt/UIImages/InGame/JewelSocketEmpty', width: 62, height: 62 });
    expect(Object.keys(built.jewelSockets.fills)).toEqual(['JewelStr', 'JewelDex', 'JewelInt', 'JewelDiamond'].map((jewel) => `Metadata/Items/Jewels/${jewel}`));
  });

  it("draws the sockets with the game's empty socket sprite, at its size", () => {
    expect(built.sockets).toMatchObject({ ring: 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty', width: 62, height: 62 });
  });

  it("places the game's ten equipment slots, the second weapon set and the belt's, on the PoE2 panel", () => {
    expect([built.width, built.height, built.cell]).toEqual([980, 764, 78]);
    // Shown from its top frame, the header's corners over it left out.
    expect(built.view).toEqual({ x: 0, y: 30, width: 980, height: 734 });
    expect(built.slots.map((slot) => slot.id)).toEqual([
      'BodyArmour1', 'Weapon1', 'Offhand1', 'Helm1', 'Amulet1', 'Ring1', 'Ring2', 'Belt1', 'Gloves1', 'Boots1',
      'Weapon2', 'Offhand2', 'Weapon3', 'Offhand3', 'Ring3', 'LifeFlask', 'ManaFlask', 'Charm1', 'Charm2', 'Charm3', 'Charm4', 'Charm5', 'Charm6',
      'IncursionArmLeft', 'IncursionArmRight', 'IncursionLegLeft', 'IncursionLegRight',
    ]);
    // The third ring: over the left ring, level with the amulet, in its 100 px frame.
    expect(built.slots.find((slot) => slot.id === 'Ring3')).toMatchObject({ x: 294, y: 218, unlockable: true, frame: { x: 283, y: 207, width: 100, height: 100 }, source: 'inferred' });
    // The helmet's frame on the art: 2x2 cells from the layout table, its place shifted onto the art.
    expect(built.slots.find((slot) => slot.id === 'Helm1')).toMatchObject({ x: 408, y: 62, width: 156, height: 156, inventoryType: 'Helm' });
  });
});
