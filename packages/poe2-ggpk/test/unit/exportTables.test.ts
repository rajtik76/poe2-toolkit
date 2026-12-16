/** Offline unit test for the table export: the bundles and the schema are stand-ins, the files are real. */

import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBundles } from '../../src/cdnSource';
import { exportTables, mergeTableRequests } from '../../src/exportTables';

// The real cache path, a stand-in for the bundles.
vi.mock('../../src/cdnSource', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  openBundles: vi.fn(),
}));

const PATCH = '1.0.0.4.3';

/** One row of two i32 columns, `A` and `B`. */
function twoColumnTable(a: number, b: number): Uint8Array {
  const bytes = Buffer.alloc(4 + 8 + 8, 0xbb);
  bytes.writeUInt32LE(1, 0);
  bytes.writeInt32LE(a, 4);
  bytes.writeInt32LE(b, 8);

  return bytes;
}

const SCHEMA = {
  version: 7,
  createdAt: 1_797_289_730,
  tables: ['Characters', 'Stats'].map((name) => ({
    name,
    validFor: 2,
    columns: ['A', 'B'].map((column) => ({ name: column, type: 'i32', array: false, interval: false })),
  })),
};

function stubBundles(files: Record<string, Uint8Array>) {
  const tryGetFileContents = vi.fn(async (path: string) => files[path] ?? null);

  vi.mocked(openBundles).mockResolvedValue({ tryGetFileContents } as never);

  return tryGetFileContents;
}

describe('exportTables', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-tables-'));
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, text: async () => JSON.stringify(SCHEMA) }) as Response),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(openBundles).mockReset();
  });

  it('writes each table as <Name>.json, a name alone with every column', async () => {
    const tablesDir = join(dir, 'tables/English');
    const read = stubBundles({
      'Data/Balance/Characters.datc64': twoColumnTable(1, 2),
      'Data/Balance/Stats.datc64': twoColumnTable(3, 4),
    });

    await expect(
      exportTables({ patch: PATCH, tables: ['Characters', { name: 'Stats', columns: ['B'] }], tablesDir, cacheDir: join(dir, 'cache') }),
    ).resolves.toEqual({ schemaCreatedAt: 1_797_289_730 });

    expect(openBundles).toHaveBeenCalledWith(expect.objectContaining({ patch: PATCH, cacheDir: join(dir, 'cache') }));
    expect(read.mock.calls.map(([path]) => path)).toEqual(['Data/Balance/Characters.datc64', 'Data/Balance/Stats.datc64']);
    expect((await readdir(tablesDir)).sort()).toEqual(['Characters.json', 'Stats.json']);
    expect(JSON.parse(await readFile(join(tablesDir, 'Characters.json'), 'utf8'))).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, B: 4 }]);
  });

  it('keeps the schema in the patch\'s cache and decodes with it later, unless asked to refresh', async () => {
    const cacheDir = join(dir, 'cache');
    const kept = join(cacheDir, PATCH, 'schema.json');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir });
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(SCHEMA);

    // The kept schema names the columns otherwise: a later export reads it, not the network.
    const older = { ...SCHEMA, createdAt: 1_700_000_000, tables: [{ ...SCHEMA.tables[1]!, columns: SCHEMA.tables[1]!.columns.map((c, i) => ({ ...c, name: `Old${i}` })) }] };
    await writeFile(kept, JSON.stringify(older));

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir })).resolves.toEqual({ schemaCreatedAt: 1_700_000_000 });
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, Old0: 3, Old1: 4 }]);
    expect(fetch).toHaveBeenCalledOnce();

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir, refreshSchema: true })).resolves.toEqual({
      schemaCreatedAt: 1_797_289_730,
    });
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3, B: 4 }]);
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(SCHEMA);
  });

  it('keeps a schema fetched on refresh only once every table decodes with it', async () => {
    const cacheDir = join(dir, 'cache');
    const kept = join(cacheDir, PATCH, 'schema.json');
    const older = { ...SCHEMA, createdAt: 1_700_000_000 };
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir });
    await writeFile(kept, JSON.stringify(older));

    // The latest build does not name column A any more: the export fails and the patch keeps the build it had.
    const renamed = { ...SCHEMA, tables: SCHEMA.tables.map((table) => ({ ...table, columns: table.columns.map((c) => ({ ...c, name: `${c.name}2` })) })) };
    vi.mocked(fetch).mockResolvedValue({ ok: true, text: async () => JSON.stringify(renamed) } as Response);

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir, refreshSchema: true })).rejects.toThrow(
      'table "Stats": no column "A"',
    );
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(older);
  });

  it('says how to refresh when a table does not decode with the schema the patch keeps', async () => {
    const cacheDir = join(dir, 'cache');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir });

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir })).rejects.toThrow(
      `table "Stats": no column "C"\nthe table schema kept for this patch (${join(cacheDir, PATCH, 'schema.json')}) is dat-schema's build of ` +
        '2026-12-14T23:08:50.000Z: decode with refreshSchema (--refresh-schema) to use the latest',
    );
  });

  it('passes the CDN host on', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(0, 0) });

    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir, cdnHost: 'https://mirror.example' });

    expect(openBundles).toHaveBeenCalledWith(expect.objectContaining({ cdnHost: 'https://mirror.example' }));
  });

  it('rejects a table the patch does not have', async () => {
    stubBundles({});

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir })).rejects.toThrow('patch 1.0.0.4.3 has no table "Stats"');
  });

  it('names the table in a decoding error, with no refresh to suggest for a schema fetched just now', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(0, 0) });

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir: dir })).rejects.toThrow(
      /^table "Stats": no column "C"$/,
    );
  });

  it('decodes a table asked for twice only once', async () => {
    const read = stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }, { name: 'Stats', columns: ['B'] }], tablesDir: dir, cacheDir: dir });

    expect(read).toHaveBeenCalledOnce();
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3, B: 4 }]);
  });
});

describe('mergeTableRequests', () => {
  it('asks for a table once, with the columns of every request, in the order the tables first come', () => {
    expect(
      mergeTableRequests([
        { name: 'Stats', columns: ['Id'] },
        { name: 'Mods', columns: ['Id'] },
        { name: 'Stats', columns: ['Text', 'Id'] },
      ]),
    ).toEqual([
      { name: 'Stats', columns: ['Id', 'Text'] },
      { name: 'Mods', columns: ['Id'] },
    ]);
  });

  it('decodes every column of a table any request names alone, whichever comes first', () => {
    expect(mergeTableRequests(['Stats', { name: 'Stats', columns: ['Id'] }])).toEqual([{ name: 'Stats' }]);
    expect(mergeTableRequests([{ name: 'Stats', columns: ['Id'] }, { name: 'Stats' }])).toEqual([{ name: 'Stats' }]);
  });
});
