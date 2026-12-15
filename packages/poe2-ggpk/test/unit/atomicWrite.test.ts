/** Offline unit test for the atomic file write. */

import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { writeFileAtomic } from '../../src/atomicWrite';

describe('writeFileAtomic', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'poe2-ggpk-atomic-'));
  });

  it('writes the file and leaves no temp file beside it', async () => {
    await writeFileAtomic(join(dir, 'table.json'), '[1]');
    await writeFileAtomic(join(dir, 'table.json'), new Uint8Array([91, 50, 93]));

    expect(await readFile(join(dir, 'table.json'), 'utf8')).toBe('[2]');
    expect(await readdir(dir)).toEqual(['table.json']);
  });

  it('removes its temp file when the write cannot finish', async () => {
    // A directory with something in it cannot be replaced by a file, so the rename fails.
    await mkdir(join(dir, 'taken'));
    await writeFile(join(dir, 'taken/inside'), '');

    await expect(writeFileAtomic(join(dir, 'taken'), 'x')).rejects.toThrow();
    expect(await readdir(dir)).toEqual(['taken']);
  });
});
