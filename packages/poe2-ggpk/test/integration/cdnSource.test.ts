/**
 * Integration check for the CDN source against the local GGPK extract: it must serve tables, raw files and sprites. Its
 * DDS decoding is pinned by the tree extractor's golden PNG hashes, the portraits (BC7) and the icon atlas (BC1/BC3).
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { createCdnSource } from '../../src/cdnSource';
import { CACHE_DIR, PATCH, TABLES_DIR, TOOLS_DIR, extractAvailable } from '../paths';

const PSG_FILE = join(TOOLS_DIR, 'files/metadata@passiveskillgraph.psg');

async function source() {
  return createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
}

describe.skipIf(!extractAvailable())('createCdnSource', () => {
  it('serves a decoded table matching the on-disk extract', async () => {
    const src = await source();
    const characters = await src.table('Characters');
    const onDisk = JSON.parse(readFileSync(join(TABLES_DIR, 'Characters.json'), 'utf8'));

    expect(characters).toEqual(onDisk);
    expect(characters.length).toBeGreaterThan(0);
  });

  it.skipIf(!existsSync(PSG_FILE))('serves a raw file by its GGPK path', async () => {
    const src = await source();
    const bytes = await src.file('metadata/passiveskillgraph.psg');

    expect(bytes).not.toBeNull();
    expect(bytes!.length).toBe(readFileSync(PSG_FILE).length);
  });

  /** The sprite index is fetched once and shared, so lookups that arrive during that fetch have to wait for it. */
  it('answers concurrent sprite lookups from a single index build', async () => {
    const name = 'Art/2DArt/UIImages/InGame/SmartHover/GemHoverTitle';
    const known = await (await source()).resolveSprite(name);

    expect(known).not.toBeNull();

    // A second source starts with a cold index, so these three race that build.
    const cold = await source();
    const [first, second, image] = await Promise.all([
      cold.resolveSprite(name),
      cold.resolveSprite(name),
      cold.uiSprite(name),
    ]);

    expect(first).toEqual(known);
    expect(second).toEqual(known);
    expect(image).not.toBeNull();
  });
});
