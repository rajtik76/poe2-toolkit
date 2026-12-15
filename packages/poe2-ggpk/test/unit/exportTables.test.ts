/** Offline unit test for the table export: the bundles and the schema are stand-ins, the files are real. */

import { mkdtemp, readFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { openBundles } from '../../src/cdnSource';
import { exportTables, mergeTableRequests } from '../../src/exportTables';

vi.mock('../../src/cdnSource', () => ({ openBundles: vi.fn() }));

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
      vi.fn(async () => ({ ok: true, json: async () => SCHEMA }) as Response),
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

    await exportTables({ patch: PATCH, tables: ['Characters', { name: 'Stats', columns: ['B'] }], tablesDir, cacheDir: join(dir, 'cache') });

    expect(openBundles).toHaveBeenCalledWith(expect.objectContaining({ patch: PATCH, cacheDir: join(dir, 'cache') }));
    expect(read.mock.calls.map(([path]) => path)).toEqual(['Data/Balance/Characters.datc64', 'Data/Balance/Stats.datc64']);
    expect((await readdir(tablesDir)).sort()).toEqual(['Characters.json', 'Stats.json']);
    expect(JSON.parse(await readFile(join(tablesDir, 'Characters.json'), 'utf8'))).toEqual([{ _index: 0, A: 1, B: 2 }]);
    expect(JSON.parse(await readFile(join(tablesDir, 'Stats.json'), 'utf8'))).toEqual([{ _index: 0, B: 4 }]);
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

  it('names the table in a decoding error', async () => {
    stubBundles({ 'Data/Balance/Stats.datc64': twoColumnTable(0, 0) });

    await expect(exportTables({ patch: PATCH, tables: [{ name: 'Stats', columns: ['C'] }], tablesDir: dir, cacheDir: dir })).rejects.toThrow(
      'table "Stats": no column "C"',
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
