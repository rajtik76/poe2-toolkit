/** Removing the bundle cache of patches no longer needed: the cache keeps a folder per patch and never empties itself. */

import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

export interface PruneCacheOptions {
  /** The `cacheDir` given to `createCdnSource` and `exportTables`. */
  cacheDir: string;
  /** The patches whose folders stay, e.g. the live one. */
  keep: readonly string[];
}

/** What every patch folder this package fills holds once it is used: the bundle index, or the table schema. */
const MARKERS = ['_.index.bin', 'schema.json'];

/** The name of a patch folder: a patch version, such as 1.0.0.3.3. A copy named `1.0.0.3.3-backup` is not one. */
const PATCH_NAME = /^\d+(\.\d+)+$/;

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

/** A folder of the cache this package made for a patch: anything else there is not its to delete. */
async function isPatchFolder(dir: string): Promise<boolean> {
  for (const marker of MARKERS) {
    if (await exists(join(dir, marker))) {
      return true;
    }
  }

  return false;
}

/**
 * Removes the cache of every patch but those in `keep`, and returns the patches removed. Only the folders this package
 * made for a patch go, named by its version and holding its bundle index or table schema; any other file or folder in
 * `cacheDir` stays. It runs only when called: a cache may be shared, or
 * hold an older patch on purpose, and a patch removed has to be downloaded again (about 850 MB for 1.0).
 */
export async function pruneCache({ cacheDir, keep }: PruneCacheOptions): Promise<string[]> {
  const entries = await readdir(cacheDir, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') {
      return [];
    }

    throw error;
  });
  const removed: string[] = [];

  for (const entry of entries) {
    const dir = join(cacheDir, entry.name);

    if (entry.isDirectory() && PATCH_NAME.test(entry.name) && !keep.includes(entry.name) && (await isPatchFolder(dir))) {
      await rm(dir, { recursive: true, force: true });
      removed.push(entry.name);
    }
  }

  return removed.sort();
}
