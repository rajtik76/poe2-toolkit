/** Offline unit test for removing the cache of other patches: real folders in a temporary directory. */

import { mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { pruneCache } from '../../src/pruneCache';

/** A folder in `cacheDir` holding the given files. */
async function folder(cacheDir: string, name: string, files: string[]): Promise<void> {
  await mkdir(join(cacheDir, name), { recursive: true });

  for (const file of files) {
    await writeFile(join(cacheDir, name, file), '');
  }
}

describe('pruneCache', () => {
  it('removes the patch folders the package made, other than those kept, and nothing else, a copy or a look-alike included', async () => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-prune-'));
    await folder(cacheDir, '1.0.0.4.3', ['_.index.bin', 'schema.json']);
    await folder(cacheDir, '1.0.0.3.3', ['_.index.bin', 'Folders@art.bundle.bin']);
    await folder(cacheDir, '1.0.0.2', ['schema.json']);
    await folder(cacheDir, 'snapshots', ['notes.txt']);
    await folder(cacheDir, '1.0.0.3.3-backup', ['_.index.bin']);
    await folder(cacheDir, 'my-config', ['schema.json']);
    await folder(cacheDir, '1.0.0.1', ['notes.txt']);
    await writeFile(join(cacheDir, 'README'), '');

    await expect(pruneCache({ cacheDir, keep: ['1.0.0.4.3'] })).resolves.toEqual(['1.0.0.2', '1.0.0.3.3']);
    expect((await readdir(cacheDir)).sort()).toEqual(['1.0.0.1', '1.0.0.3.3-backup', '1.0.0.4.3', 'README', 'my-config', 'snapshots']);
  });

  it('removes nothing from a cache that is not there', async () => {
    await expect(pruneCache({ cacheDir: join(tmpdir(), 'poe2-ggpk-no-such-cache'), keep: [] })).resolves.toEqual([]);
  });

  it('fails on a cache it cannot read', async () => {
    const cacheDir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-prune-'));
    await writeFile(join(cacheDir, 'file'), '');

    await expect(pruneCache({ cacheDir: join(cacheDir, 'file'), keep: [] })).rejects.toThrow('ENOTDIR');
  });
});
