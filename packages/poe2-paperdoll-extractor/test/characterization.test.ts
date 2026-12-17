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

  // Newer than the golden data, compared on its own.
  it('reproduces it exactly', () => {
    const older: Partial<PaperdollData> = { ...built };

    delete older.sockets;
    expect(older).toEqual(JSON.parse(readFileSync(GOLDEN, 'utf8')));
  });

  it("draws the sockets with the game's empty socket sprite, at its size", () => {
    expect(built.sockets).toMatchObject({ ring: 'Art/2DArt/UIImages/InGame/SoulCoresSocketEmpty', width: 62, height: 62 });
  });

  it("places the game's ten equipment slots, the second weapon set and the belt's, on the PoE2 panel", () => {
    expect([built.width, built.height, built.cell]).toEqual([980, 764, 78]);
    expect(built.slots.map((slot) => slot.id)).toEqual([
      'BodyArmour1', 'Weapon1', 'Offhand1', 'Helm1', 'Amulet1', 'Ring1', 'Ring2', 'Belt1', 'Gloves1', 'Boots1',
      'Weapon2', 'Offhand2', 'LifeFlask', 'ManaFlask', 'Charm1', 'Charm2', 'Charm3',
    ]);
    // The helmet's frame on the art: 2x2 cells from the layout table, its place shifted onto the art.
    expect(built.slots.find((slot) => slot.id === 'Helm1')).toMatchObject({ x: 408, y: 62, width: 156, height: 156, inventoryType: 'Helm' });
  });
});
