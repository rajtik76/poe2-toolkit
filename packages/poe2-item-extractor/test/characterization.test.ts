/** Characterization test: rebuild item data from a real GGPK extract and assert it reproduces the deployed golden `items.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildItems } from '../src/buildItems';
import type { ItemData } from '../src/buildItems';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_ITEMS = join(GOLDEN, 'items.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/** Fields newer than the golden data, compared on their own: the class label and the implicit mods. */
function withoutNewer(item: ItemData[string]): object {
  const older: Partial<ItemData[string]> = { ...item };

  delete older.classLabel;
  delete older.classLabelMarkup;
  delete older.implicits;

  return older;
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'BaseItemTypes.json')) && existsSync(GOLDEN_ITEMS);
}

describe.skipIf(!available())('items 1:1 against the deployed golden', () => {
  let built: ItemData;
  let golden: ItemData;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildItems(source);
    golden = JSON.parse(readFileSync(GOLDEN_ITEMS, 'utf8')) as ItemData;
  });

  it('reproduces every base exactly', () => {
    // Compared item by item, naming the ones that differ: a diff of the whole map would not fit in memory.
    expect(Object.keys(built)).toEqual(Object.keys(golden));
    expect(Object.keys(built).filter((name) => !isDeepStrictEqual(withoutNewer(built[name]!), golden[name]))).toEqual([]);
  });

  it("labels a base by its class as the game's item tooltip does", () => {
    expect(built['Crude Bow']).toMatchObject({ classLabel: 'Bow', classLabelMarkup: '[Bow]' });
    expect(built['Wrapped Quarterstaff']).toMatchObject({ classLabel: 'Quarterstaff', classLabelMarkup: '[Quarterstaff]' });
    expect(built['Rusted Cuirass']).toMatchObject({ classLabel: 'Body Armour' });
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.classLabel !== null)).toEqual([]);
  });

  it('gives a base its implicit mods, a unique none', () => {
    expect(built['Iron Ring']?.implicits).toEqual(['RingImplicitPhysicalDamage1']);
    expect(built['Crude Bow']?.implicits).toEqual([]);
    expect(Object.values(built).filter((item) => item.rarity === 'unique' && item.implicits.length > 0)).toEqual([]);
  });
});
