/** Offline unit test for the `poe2-export-tables` command: the export itself and the patch server are stand-ins. */

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXPORT_TABLES_USAGE, exportTablesCli } from '../../src/cli/exportTables';
import { exportTables } from '../../src/exportTables';
import { pruneCache } from '../../src/pruneCache';

// The real merge, a stand-in for the export itself.
vi.mock('../../src/exportTables', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  exportTables: vi.fn(async () => ({ schemaCreatedAt: 1_797_289_730, decoded: ['Stats', 'Mods'], removed: [] })),
}));

vi.mock('../../src/pruneCache', () => ({ pruneCache: vi.fn(async () => ['1.0.0.3.3']) }));

// Never reach the real patch server from a unit test: "latest" resolves to a fixed version.
vi.mock('@poe2-toolkit/patch-version', () => ({
  LATEST_PATCH: 'latest',
  resolvePatch: vi.fn(async (patch: string) => (patch === 'latest' ? '1.0.0.4.3' : patch)),
}));

/** A project with packages in its node_modules, each an ES module with the given source. */
function project(packages: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'poe2-export-tables-'));

  writeFileSync(join(root, 'package.json'), '{"name":"app","private":true}');

  for (const [name, source] of Object.entries(packages)) {
    const dir = join(root, 'node_modules', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, type: 'module', exports: { '.': { default: './index.js' } } }));
    writeFileSync(join(dir, 'index.js'), source);
  }

  return root;
}

const FLAGS = ['--tables', './tables/English', '--cache', './.cache'];

describe('exportTablesCli', () => {
  let stderr: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  });

  afterEach(() => {
    stderr.mockRestore();
    vi.mocked(exportTables).mockClear();
    vi.mocked(pruneCache).mockClear();
  });

  it('passes the requests of every package on as they come, and counts a table they share once', async () => {
    const cwd = project({
      '@poe2-toolkit/a-extractor':
        "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }, { name: 'Mods', columns: ['Id', 'Domain'] }];",
      '@poe2-toolkit/b-extractor':
        "export const GGPK_COLUMNS = [{ name: 'Tags', columns: ['Id'] }, { name: 'Stats', columns: ['Text'] }];",
    });
    const argv = ['--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/a-extractor,@poe2-toolkit/b-extractor', ...FLAGS];

    await expect(exportTablesCli(argv, cwd)).resolves.toBe(
      'patch 1.0.0.4.3: 2 tables decoded into ./tables/English, 1 of the 3 asked for already there (table schema of 2026-12-14T23:08:50.000Z)\n',
    );
    expect(exportTables).toHaveBeenCalledWith({
      patch: '1.0.0.4.3',
      // Unmerged: exportTables merges them itself and checks the columns each names.
      tables: [
        { name: 'Stats', columns: ['Id'] },
        { name: 'Mods', columns: ['Id', 'Domain'] },
        { name: 'Tags', columns: ['Id'] },
        { name: 'Stats', columns: ['Text'] },
      ],
      tablesDir: './tables/English',
      cacheDir: './.cache',
      refreshSchema: false,
      redecode: false,
    });
    expect(stderr).not.toHaveBeenCalled();
    expect(pruneCache).not.toHaveBeenCalled();
  });

  it('says how many tables it removed', async () => {
    const cwd = project({ '@poe2-toolkit/a-extractor': "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }];" });
    vi.mocked(exportTables).mockResolvedValueOnce({ schemaCreatedAt: 1_797_289_730, decoded: ['Stats'], removed: ['Mods', 'Tags'] });

    await expect(exportTablesCli(['--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/a-extractor', ...FLAGS], cwd)).resolves.toBe(
      'patch 1.0.0.4.3: 1 tables decoded into ./tables/English, 0 of the 1 asked for already there (table schema of 2026-12-14T23:08:50.000Z)\n' +
        'removed 2 tables no longer held\n',
    );
  });

  it('removes the cache of every other patch on --prune-cache, and says which', async () => {
    const cwd = project({ '@poe2-toolkit/a-extractor': "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }];" });
    const argv = ['--patch', '1.0.0.4.3', '--prune-cache', '--tables-from', '@poe2-toolkit/a-extractor', ...FLAGS];

    await expect(exportTablesCli(argv, cwd)).resolves.toMatch(/\nremoved the cache of patch 1\.0\.0\.3\.3\n$/);
    expect(pruneCache).toHaveBeenCalledWith({ cacheDir: './.cache', keep: ['1.0.0.4.3'] });

    vi.mocked(pruneCache).mockResolvedValueOnce([]);

    await expect(exportTablesCli(argv, cwd)).resolves.toMatch(/\nno cache of another patch to remove\n$/);
  });

  it('decodes the folder again on --redecode', async () => {
    const cwd = project({ '@poe2-toolkit/a-extractor': "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }];" });

    await exportTablesCli(['--patch', '1.0.0.4.3', '--redecode', '--tables-from', '@poe2-toolkit/a-extractor', ...FLAGS], cwd);

    expect(exportTables).toHaveBeenCalledWith(expect.objectContaining({ patch: '1.0.0.4.3', redecode: true, refreshSchema: false }));
  });

  it('fetches the table schema again on --refresh-schema, wherever it stands', async () => {
    const cwd = project({ '@poe2-toolkit/a-extractor': "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }];" });

    await exportTablesCli(['--refresh-schema', '--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/a-extractor', ...FLAGS], cwd);

    expect(exportTables).toHaveBeenCalledWith(
      expect.objectContaining({ patch: '1.0.0.4.3', tablesDir: './tables/English', cacheDir: './.cache', refreshSchema: true }),
    );
  });

  it('takes every column of each table from a package that only has GGPK_TABLES', async () => {
    const cwd = project({ '@poe2-toolkit/old-extractor': "export const GGPK_TABLES = ['Stats', 'Mods'];" });

    await exportTablesCli(['--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/old-extractor', ...FLAGS], cwd);

    expect(exportTables).toHaveBeenCalledWith(expect.objectContaining({ tables: ['Stats', 'Mods'] }));
  });

  it('turns "latest" into the live version and says so', async () => {
    const cwd = project({ '@poe2-toolkit/a-extractor': "export const GGPK_COLUMNS = [{ name: 'Stats', columns: ['Id'] }];" });

    await exportTablesCli(['--patch', 'latest', '--tables-from', '@poe2-toolkit/a-extractor', ...FLAGS], cwd);

    expect(exportTables).toHaveBeenCalledWith(expect.objectContaining({ patch: '1.0.0.4.3' }));
    expect(stderr).toHaveBeenCalledWith('patch: latest -> 1.0.0.4.3 (the tables are decoded from 1.0.0.4.3)\n');
  });

  it('rejects a package with neither GGPK_COLUMNS nor GGPK_TABLES', async () => {
    const cwd = project({ '@poe2-toolkit/tree-core': 'export const buildScene = () => null;' });

    await expect(exportTablesCli(['--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/tree-core', ...FLAGS], cwd)).rejects.toThrow(
      '@poe2-toolkit/tree-core exports neither GGPK_COLUMNS nor GGPK_TABLES',
    );
    expect(exportTables).not.toHaveBeenCalled();
  });

  it('rejects a package the project does not have', async () => {
    const cwd = project({});

    await expect(exportTablesCli(['--patch', '1.0.0.4.3', '--tables-from', '@poe2-toolkit/nope', ...FLAGS], cwd)).rejects.toThrow(
      "Cannot find module '@poe2-toolkit/nope'",
    );
  });

  it('throws with the usage on a missing flag', async () => {
    await expect(exportTablesCli(['--patch', 'latest', ...FLAGS])).rejects.toThrow(`missing --tables-from\nusage: ${EXPORT_TABLES_USAGE}`);
  });
});
