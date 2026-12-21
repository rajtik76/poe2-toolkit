/** item-core on the real data: the item and rune extractors' output of a local GGPK extract. Skipped without one. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { buildItems } from '@poe2-toolkit/item-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import { buildRunes } from '@poe2-toolkit/rune-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { beforeAll, describe, expect, it } from 'vitest';

import { augmentSlots, jewelProblem, newItem, newUnique, socket, socketedAugments, socketJewel, socketLimit, socketProblem } from '../src/index';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'SoulCoreStatCategories.json')) && existsSync(join(EXTRACT, 'config.json'));
}

describe.skipIf(!available())('item-core on the real data', () => {
  let data: { items: ItemData; augments: RuneData };

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') });

    data = { items: await buildItems(source), augments: await buildRunes(source) };
  });

  it("puts a rune's slots on the items the game puts them on", () => {
    const slots = (base: string) => augmentSlots(data.items[base]!, data.augments['Iron Rune']!);

    expect(['Vaal Cuirass', 'Makeshift Crossbow', 'Withered Wand', 'Wooden Buckler', 'Twig Focus', 'Iron Ring'].map(slots)).toEqual([
      ['Armour'],
      ['Martial Weapon'],
      ['Wand or Staff'],
      ['Armour'],
      ['Armour'],
      [],
    ]);
  });

  it('sockets a body armour as many times as it rolls, and keeps a second of a limited rune out', () => {
    let item = newItem(data, 'Vaal Cuirass', 'rare');

    expect(item.sockets).toEqual([null, null]);
    item = socket(data, item, 0, 'Warding Rune of Protection');
    expect(socketProblem(data, item, 1, 'Warding Rune of Protection')).toBe('limit');
    item = socket(data, item, 1, 'Iron Rune');
    expect(socketedAugments(data, item).augmentSlots).toEqual(['Armour']);
  });

  it("keeps one Ancient Augment and one of Aldur's Legacy to an item, and a unique free of the runes that go in none", () => {
    const gazed = socket(data, newItem(data, 'Vaal Cuirass', 'rare'), 0, "Amanamu's Gaze");
    const legacy = socket(data, newItem(data, 'Vaal Cuirass', 'rare'), 0, 'Legacy of Kingsguard');
    const unique = { ...newItem(data, 'Vaal Cuirass', 'unique'), unique: "Kaom's Heart" };

    expect(socketProblem(data, gazed, 1, "Tecrod's Gaze")).toBe('limit');
    expect(socketProblem(data, legacy, 1, 'Legacy of Blackbraid')).toBe('limit');
    expect(socketProblem(data, unique, 0, "Medved's Tending")).toBe('unique');
  });

  it("gives Tabula Rasa six jewel sockets and Safrin's Resolve one for a Ruby, Cadigan's Epiphany gloves one", () => {
    const jewel = (base: string) => ({ base, rarity: 'rare' as const, sockets: [] });
    const tabula = newUnique(data, 'Garment', 'Tabula Rasa');
    const safrin = newUnique(data, 'Iron Ring', "Sekhema's Resolve Fire");
    const gloves = socket(data, newItem(data, 'Stocky Mitts', 'rare'), 0, "Cadigan's Epiphany");

    expect(tabula.jewels).toHaveLength(6);
    expect(tabula.sockets).toEqual([]);
    expect(socketJewel(data, tabula, 2, jewel('Time-Lost Diamond')).jewels![2]).toEqual(jewel('Time-Lost Diamond'));
    expect(jewelProblem(data, safrin, 0, jewel('Emerald'))).toBe('only');
    expect(jewelProblem(data, safrin, 0, jewel('Ruby'))).toBeNull();
    expect(gloves).toMatchObject({ sockets: [], socketsDestroyedBy: "Cadigan's Epiphany", jewels: [null] });
    expect(socketLimit(data, gloves)).toBe(0);
  });
});
