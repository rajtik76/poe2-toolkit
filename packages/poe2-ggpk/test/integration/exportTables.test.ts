/**
 * Integration check for the table export against the local GGPK extract: decoded again from the bundle cache, a table
 * must come out as the extract has it. Needs the network the first time, for the table schema the patch then keeps.
 */

import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { exportTables } from '../../src/exportTables';
import type { TableRow } from '../../src/source';
import { CACHE_DIR, PATCH, TABLES_DIR, extractAvailable } from '../paths';

/** A table of plain columns, and the two that carry a column the schema leaves unnamed. */
const TABLES = ['Characters', 'PassiveSkills', 'QuestStaticRewards'].filter((name) => existsSync(join(TABLES_DIR, `${name}.json`)));

function readTable(dir: string, name: string): TableRow[] {
  return JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8')) as TableRow[];
}

describe.skipIf(!extractAvailable())('exportTables', () => {
  it('decodes the tables as the extract has them', async () => {
    const tablesDir = mkdtempSync(join(tmpdir(), 'poe2-ggpk-export-'));
    const onDisk = new Map(TABLES.map((name) => [name, readTable(TABLES_DIR, name)]));
    const tables = TABLES.map((name) => ({ name, columns: Object.keys(onDisk.get(name)![0]!).filter((column) => column !== '_index') }));

    await exportTables({ patch: PATCH, tables, tablesDir, cacheDir: CACHE_DIR });

    for (const name of TABLES) {
      expect(readTable(tablesDir, name), name).toEqual(onDisk.get(name));
    }
  });
});
