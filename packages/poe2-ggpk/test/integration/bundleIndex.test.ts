/** The indexed lookup against `pathofexile-dat`'s own `FileLoader` on the real bundle index: same bytes, same misses. */

import { join } from 'node:path';
import { FileLoader } from 'pathofexile-dat/bundles.js';
import { describe, expect, it } from 'vitest';

import { IndexedFileLoader } from '../../src/bundleIndex';
import { CdnCachingLoader } from '../../src/cdnSource';
import { CACHE_DIR, PATCH, extractAvailable } from '../paths';

const PATHS = [
  'metadata/passiveskillgraph.psg',
  'data/statdescriptions/passive_skill_stat_descriptions.csd',
  'art/uiimages1.txt',
  'Data/Balance/PassiveSkills.datc64',
  'metadata/no/such/file.csd',
];

describe.skipIf(!extractAvailable())('IndexedFileLoader', () => {
  it('serves what FileLoader serves, misses included', async () => {
    const bundles = new CdnCachingLoader('https://patch-poe2.poecdn.com', PATCH, join(CACHE_DIR, PATCH));
    const indexed = await IndexedFileLoader.create(bundles);
    const stock = await FileLoader.create(bundles);

    for (const path of PATHS) {
      expect(await indexed.tryGetFileContents(path), path).toEqual(await stock.tryGetFileContents(path));
    }

    await expect(indexed.getFileContents(PATHS.at(-1)!)).rejects.toThrow();
  });
});
