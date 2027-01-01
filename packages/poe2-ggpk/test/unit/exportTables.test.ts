/** Offline unit test for the table export: the bundles and the schema are stand-ins, the files are real. */

import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBundles } from '../../src/cdnSource';
import { exportTables } from '../../src/exportTables';
import { packageVersion } from '../../src/packageVersion';
import { shippedSchema } from '../../src/shippedSchema';

// The real cache path, a stand-in for the bundles.
vi.mock('../../src/cdnSource', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  openBundles: vi.fn(),
}));
vi.mock('../../src/shippedSchema', () => ({ shippedSchema: vi.fn() }));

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
  createdAt: 1_797_600_000,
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
    vi.mocked(shippedSchema).mockResolvedValue(JSON.stringify(SCHEMA));
    vi.stubGlobal('fetch', vi.fn());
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
    ).resolves.toEqual({ schemaCreatedAt: 1_797_600_000, decoded: ['Characters', 'Stats'], removed: [] });

    expect(openBundles).toHaveBeenCalledWith(expect.objectContaining({ patch: PATCH, cacheDir: join(dir, 'cache') }));
    expect(read.mock.calls.map(([path]) => path)).toEqual(['Data/Balance/Characters.datc64', 'Data/Balance/Stats.datc64']);
    expect((await readdir(tablesDir)).sort()).toEqual(['Characters.json', 'Stats.json', '_export.json']);
    expect(JSON.parse(await readFile(join(tablesDir, '_export.json'), 'utf8'))).toEqual({
      patch: PATCH,
      schemaCreatedAt: 1_797_600_000,
      version: packageVersion(),
      tables: [{ name: 'Characters', columns: ['A', 'B'], whole: true }, { name: 'Stats', columns: ['B'] }],
    });
    expect(JSON.parse(await readFile(join(tablesDir, 'Characters.json'), 'utf8'))).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, B: 4 }]);
  });

  /** SCHEMA as of another build, its columns A and B renamed. */
  const renamed = (createdAt: number, suffix: string) => ({
    ...SCHEMA, createdAt, tables: SCHEMA.tables.map((table) => ({ ...table, columns: table.columns.map((c) => ({ ...c, name: `${c.name}${suffix}` })) })),
  });

  it('decodes with the shipped schema, and with the latest on refresh, which the patch keeps until a newer one is shipped', async () => {
    const cacheDir = join(dir, 'cache');
    const kept = join(cacheDir, PATCH, 'schema.json');
    const stats = async () => JSON.parse(await readFile(join(dir, 'Stats.json'), 'utf8'));
    const options = { patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir };
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await exportTables(options);
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(SCHEMA);
    expect(await stats()).toEqual([{ _index: 0, A: 3, B: 4 }]);
    expect(fetch).not.toHaveBeenCalled();

    const latest = renamed(1_797_700_000, 'Latest');
    vi.mocked(fetch).mockResolvedValue({ ok: true, text: async () => JSON.stringify(latest) } as Response);

    await expect(exportTables({ ...options, refreshSchema: true })).resolves.toMatchObject({ schemaCreatedAt: 1_797_700_000 });
    expect(JSON.parse(await readFile(kept, 'utf8'))).toEqual(latest);

    // A later export with a table to decode reads the one kept, not the network.
    await rm(join(dir, 'Stats.json'));
    await expect(exportTables(options)).resolves.toMatchObject({ schemaCreatedAt: 1_797_700_000 });
    expect(await stats()).toEqual([{ _index: 0, ALatest: 3, BLatest: 4 }]);
    expect(fetch).toHaveBeenCalledOnce();

    vi.mocked(shippedSchema).mockResolvedValue(JSON.stringify(renamed(1_797_800_000, 'Next')));
    await rm(join(dir, 'Stats.json'));
    await expect(exportTables(options)).resolves.toMatchObject({ schemaCreatedAt: 1_797_800_000 });
    expect(await stats()).toEqual([{ _index: 0, ANext: 3, BNext: 4 }]);
  });

  it('keeps a schema fetched on refresh only once every table decodes with it', async () => {
    const cacheDir = join(dir, 'cache');
    const options = { patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir };
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables(options);

    // The latest build does not name column A any more: the export fails, with no refresh to suggest, and the patch keeps the build it had.
    vi.mocked(fetch).mockResolvedValue({ ok: true, text: async () => JSON.stringify(renamed(1_800_000_000, '2')) } as Response);

    await expect(exportTables({ ...options, refreshSchema: true })).rejects.toThrow(/^table "Stats": no column "A"$/);
    expect(JSON.parse(await readFile(join(cacheDir, PATCH, 'schema.json'), 'utf8'))).toEqual(SCHEMA);
  });

  it('says how to get the latest schema when a table does not decode with the one at hand', async () => {
    const options = { patch: PATCH, tablesDir: dir, cacheDir: join(dir, 'cache') };
    const hint = "\nthe table schema is dat-schema's build of 2026-12-18T13:20:00.000Z: decode with refreshSchema (--refresh-schema) to use the latest";
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ ...options, tables: ['Stats'] });

    // Stats is held whole, yet a column the schema does not name is decoded, and fails, rather than taken as held.
    await expect(exportTables({ ...options, tables: [{ name: 'Stats', columns: ['C'] }] })).rejects.toThrow(`table "Stats": no column "C"${hint}`);
  });

  it('fails on a patch that put a column into a table, rather than read the ones after it from the wrong place', async () => {
    const grown = Buffer.alloc(4 + 12 + 8, 0xbb);
    [1, 3, 99, 4].forEach((value, at) => grown.writeInt32LE(value, at * 4));
    stubBundles({ 'Data/Balance/Stats.datc64': grown });

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['B'] }], tablesDir: dir, cacheDir: dir })).rejects.toThrow(
      /^table "Stats": the schema's columns take 8 bytes and a row has 12: the schema does not match the table\nthe table schema is .* refreshSchema/,
    );
  });

  it('decodes nothing the folder already holds, without the schema or the bundles, offline too', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });
    await exportTables({ patch: PATCH, tables: ['Stats'], tablesDir: dir, cacheDir: dir });
    vi.mocked(openBundles).mockClear();
    vi.mocked(fetch).mockClear();
    await rm(join(dir, PATCH, 'schema.json'));

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['A'] }], tablesDir: dir, cacheDir: dir })).resolves.toEqual({
      schemaCreatedAt: 1_797_600_000,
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
    // The schema names only the first column of Stats, and has no table Gone.
    const schema = { ...SCHEMA, tables: [{ ...SCHEMA.tables[1]!, columns: [SCHEMA.tables[1]!.columns[0]!, { name: null, type: 'i32', array: false, interval: false }] }] };
    vi.mocked(shippedSchema).mockResolvedValue(JSON.stringify(schema));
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
    // The schema puts a column of an unknown type before C: C is named, but the reader cannot place it.
    const schema = {
      ...SCHEMA,
      tables: [{ ...SCHEMA.tables[1]!, columns: [SCHEMA.tables[1]!.columns[0]!, { name: 'X', type: 'newtype', array: false, interval: false }, { name: 'C', type: 'i32', array: false, interval: false }] }],
    };
    vi.mocked(shippedSchema).mockResolvedValue(JSON.stringify(schema));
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

  it('checks the columns one request names for a table another asks for whole', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(3, 4) });

    await expect(exportTables({ patch: PATCH, tables: ['Stats', { name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir: dir })).rejects.toThrow(
      /^table "Stats": no column "C"\n/,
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
