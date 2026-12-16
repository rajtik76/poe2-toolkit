/** Offline unit test for the table export: the bundles and the schema are stand-ins, the files are real. */

import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBundles } from '../../src/cdnSource';
import { exportTables } from '../../src/exportTables';
import { packageVersion } from '../../src/packageVersion';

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
    ).resolves.toEqual({ schemaCreatedAt: 1_797_289_730, decoded: ['Characters', 'Stats'], removed: [] });

    expect(openBundles).toHaveBeenCalledWith(expect.objectContaining({ patch: PATCH, cacheDir: join(dir, 'cache') }));
    expect(read.mock.calls.map(([path]) => path)).toEqual(['Data/Balance/Characters.datc64', 'Data/Balance/Stats.datc64']);
    expect((await readdir(tablesDir)).sort()).toEqual(['Characters.json', 'Stats.json', '_export.json']);
    expect(JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8'))).toEqual({
      patch: PATCH,
      schemaCreatedAt: 1_797_289_730,
      version: packageVersion(),
      tables: [{ name: 'Characters', columns: ['A', 'B'], whole: true }, { name: 'Stats', columns: ['B'] }],
    });
    expect(JSON.parse(await readFile(join(tablesDir, 'Characters.json'), 'utf8'))).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, B: 4 }]);
  });

  it('keeps the schema in the patch\'s cache and decodes with it later, unless asked to refresh', async () => {
    const cacheDir = join(dir, 'cache');
    const kept = join(cacheDir, PATCH, 'schema.json');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir });
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(SCHEMA);

    // The kept schema names the columns otherwise: a later export with a table to decode reads it, not the network, and
    // as it is not the schema the folder was decoded with, starts the folder again with it.
    const older = { ...SCHEMA, createdAt: 1_700_000_000, tables: [{ ...SCHEMA.tables[1]!, columns: SCHEMA.tables[1]!.columns.map((c, i) => ({ ...c, name: `Old${i}` })) }] };
    await writeFile(kept, JSON.stringify(older));
    await rm(join(dir, 'Stats.json'));

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir })).resolves.toMatchObject({ schemaCreatedAt: 1_700_000_000 });
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, Old0: 3, Old1: 4 }]);
    expect(fetch).toHaveBeenCalledOnce();

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir, refreshSchema: true })).resolves.toMatchObject({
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
    await exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir });
    await writeFile(kept, JSON.stringify(older));

    // The latest build does not name column A any more: the export fails and the patch keeps the build it had.
    const renamed = { ...SCHEMA, createdAt: 1_800_000_000, tables: SCHEMA.tables.map((table) => ({ ...table, columns: table.columns.map((c) => ({ ...c, name: `${c.name}2` })) })) };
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

    // Stats is held whole, yet a column the schema does not name is decoded, and fails, rather than taken as held.
    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir })).rejects.toThrow(
      `table "Stats": no column "C"\nthe table schema kept for this patch (${join(cacheDir, PATCH, 'schema.json')}) is dat-schema's build of ` +
        '2026-12-14T23:08:50.000Z: decode with refreshSchema (--refresh-schema) to use the latest',
    );
  });

  it('decodes nothing the folder already holds, without the schema or the bundles, offline too', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir });
    vi.mocked(openBundles).mockClear();
    vi.mocked(fetch).mockClear();
    await rm(join(dir, PATCH, 'schema.json'));

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir: dir })).resolves.toEqual({
      schemaCreatedAt: 1_797_289_730,
      decoded: [],
      removed: [],
    });
    expect(openBundles).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('decodes every table of the folder again under another version of the package, so a decoder fix reaches them', async () => {
    const tablesDir = join(dir, 'tables');
    const read = stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4), 'Data/Balance/Characters.datc64': twoColumnTable(1, 2) });
    await exportTables({ patch: PATCH, tables: ['Stats', 'Characters'], tablesDir, cacheDir: dir });
    const record = JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8'));
    await writeFile(join(tablesDir, '_export.json'), JSON.stringify({ ...record, version: '0.0.1' }));
    read.mockClear();

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir, cacheDir: dir })).resolves.toMatchObject({
      decoded: ['Stats', 'Characters'],
      removed: [],
    });
    expect(read).toHaveBeenCalledTimes(2);
    expect(JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8'))).toMatchObject({ version: packageVersion() });
  });

  it('drops, on decoding the folder again, a table the schema no longer has and the columns it leaves unnamed', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    // The patch keeps a schema that names only the first column of Stats, and has no table Gone.
    const kept = { ...SCHEMA, tables: [{ ...SCHEMA.tables[1]!, columns: [SCHEMA.tables[1]!.columns[0]!, { name: null, type: 'i32', array: false, interval: false }] }] };
    await mkdir(join(dir, PATCH), { recursive: true });
    await writeFile(join(dir, PATCH, 'schema.json'), JSON.stringify(kept));
    await mkdir(tablesDir);
    await writeFile(join(tablesDir, 'Gone.json'), '[]');
    await writeFile(join(tablesDir, 'Stats.json'), '[]');
    await writeFile(
      join(tablesDir, '_export.json'),
      JSON.stringify({ patch: PATCH, schemaCreatedAt: 1, version: '0.0.1', tables: [{ name: 'Gone' }, { name: 'Stats', columns: ['A'] }] }),
    );

    await expect(exportTables({ patch: PATCH, tables: [], tablesDir, cacheDir: dir })).resolves.toMatchObject({ decoded: ['Stats'], removed: ['Gone'] });
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3 }]);
  });

  it('drops, on decoding the folder again, a recorded column past one of a width the reader does not know', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    // The kept schema puts a column of an unknown type before C: C is named, but the reader cannot place it.
    const kept = {
      ...SCHEMA,
      tables: [{ ...SCHEMA.tables[1]!, columns: [SCHEMA.tables[1]!.columns[0]!, { name: 'X', type: 'newtype', array: false, interval: false }, { name: 'C', type: 'i32', array: false, interval: false }] }],
    };
    await mkdir(join(dir, PATCH), { recursive: true });
    await writeFile(join(dir, PATCH, 'schema.json'), JSON.stringify(kept));
    await mkdir(tablesDir);
    await writeFile(join(tablesDir, 'Stats.json'), '[]');
    await writeFile(join(tablesDir, '_export.json'), JSON.stringify({ patch: PATCH, schemaCreatedAt: 1, version: '0.0.1', tables: [{ name: 'Stats', columns: ['A', 'C'] }] }));

    await expect(exportTables({ patch: PATCH, tables: [], tablesDir, cacheDir: dir })).resolves.toMatchObject({ decoded: ['Stats'] });
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3 }]);
  });

  it('decodes the folder again on redecode, under an unchanged schema and version', async () => {
    const read = stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir });
    read.mockClear();

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir, redecode: true })).resolves.toMatchObject({
      decoded: ['Stats'],
    });
    expect(read).toHaveBeenCalledOnce();
  });

  it('clears what a stopped export left: its staging folder, and every file its record that matches no patch names', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await mkdir(join(tablesDir, '.export-staging'), { recursive: true });
    await writeFile(join(tablesDir, '.export-staging', 'Stats.json'), '[]');
    await writeFile(join(tablesDir, 'Mods.json'), '[]');
    await writeFile(join(tablesDir, 'Stats.json'), '[]');
    await writeFile(join(tablesDir, '_export.json'), JSON.stringify({ patch: '', schemaCreatedAt: 0, version: '', tables: [{ name: 'Mods' }, { name: 'Stats' }] }));

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir, cacheDir: dir })).resolves.toMatchObject({
      decoded: ['Stats'],
      removed: ['Mods'],
    });
    expect((await readdir(tablesDir)).sort()).toEqual(['Stats.json', '_export.json']);
  });

  it('decodes a table missing a column with the columns it had, and one whose file is gone', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4), 'Data/Balance/Characters.datc64': twoColumnTable(1, 2) });
    await exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }, 'Characters'], tablesDir: dir, cacheDir: dir });
    await rm(join(dir, 'Characters.json'));

    await expect(
      exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['B'] }, 'Characters'], tablesDir: dir, cacheDir: dir }),
    ).resolves.toMatchObject({ decoded: ['Stats', 'Characters'] });
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3, B: 4 }]);
    expect(JSON.parse(await readFile(join(dir, 'Characters.json'), 'utf8'))).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(JSON.parse(await readFile(join(dir, '_export.json'), 'utf8')).tables).toEqual([
      { name: 'Stats', columns: ['A', 'B'] },
      { name: 'Characters', columns: ['A', 'B'], whole: true },
    ]);
  });

  it('starts the folder again for another patch: the recorded tables go, the one asked for is decoded', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4), 'Data/Balance/Characters.datc64': twoColumnTable(1, 2) });
    await exportTables({ patch: '1.0.0.3.3', tables: ['Stats', 'Characters'], tablesDir, cacheDir: dir });

    await expect(exportTables({ patch: PATCH, tables: ['Stats'], tablesDir, cacheDir: dir })).resolves.toMatchObject({
      decoded: ['Stats'],
      removed: ['Characters'],
    });
    expect((await readdir(tablesDir)).sort()).toEqual(['Stats.json', '_export.json']);
    expect(JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8'))).toMatchObject({ patch: PATCH, tables: [{ name: 'Stats' }] });
  });

  it('leaves the folder as it was when a table fails, and nothing of the attempt behind', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4), 'Data/Balance/Characters.datc64': twoColumnTable(1, 2) });
    await exportTables({ patch: '1.0.0.3.3', tables: ['Stats'], tablesDir, cacheDir: dir });
    const before = await readFile(join(tablesDir, '_export.json'), 'utf8');

    await expect(
      exportTables({ patch: PATCH, tables: ['Stats', { name: 'Characters', columns: ['C'] }], tablesDir, cacheDir: dir }),
    ).rejects.toThrow('table "Characters": no column "C"');
    expect((await readdir(tablesDir)).sort()).toEqual(['Stats.json', '_export.json']);
    expect(await readFile(join(tablesDir, '_export.json'), 'utf8')).toBe(before);
  });

  it('leaves the files of a folder with no record alone, and records only what it decodes', async () => {
    const tablesDir = join(dir, 'tables');
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: [], tablesDir, cacheDir: dir });
    await writeFile(join(tablesDir, 'Mods.json'), '[]');

    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir, cacheDir: dir });

    expect((await readdir(tablesDir)).sort()).toEqual(['Mods.json', 'Stats.json', '_export.json']);
    expect(JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8')).tables).toEqual([{ name: 'Stats', columns: ['A', 'B'], whole: true }]);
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

  it('checks the columns one request names for a table another asks for whole', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await expect(exportTables({ patch: PATCH, tables: ['Stats', { name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir: dir })).rejects.toThrow(
      /^table "Stats": no column "C"$/,
    );
    await expect(exportTables({ patch: PATCH, tables: ['Stats', { name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir: dir })).resolves.toMatchObject({
      decoded: ['Stats'],
    });
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3, B: 4 }]);
  });

  it('decodes a table asked for twice only once', async () => {
    const read = stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }, { name: 'Stats', columns: ['B'] }], tablesDir: dir, cacheDir: dir });

    expect(read).toHaveBeenCalledOnce();
    expect(JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, A: 3, B: 4 }]);
  });
});
