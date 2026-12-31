/** The TypeScript `buildCentre` must reproduce the golden centre art exactly: every class/ascendancy portrait and hub ring of the PNG hash manifest, pixel for pixel. */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildCentre } from '../../src/buildCentre';
import { isGoldenPng, parseShaManifest } from '../helpers';
import type {ManifestEntry} from '../helpers';
import { CACHE_DIR, GOLDEN_DIR, PATCH, TABLES_DIR, goldenArtAvailable, inputsAvailable } from '../pipeline';

describe.skipIf(!inputsAvailable() || !goldenArtAvailable())('buildCentre reproduces the golden centre art', () => {
  let art: Record<string, Buffer>;
  let centreManifest: ManifestEntry[];

  beforeAll(async () => {
    const manifest = parseShaManifest(readFileSync(join(GOLDEN_DIR, 'png.sha256'), 'utf8'));
    centreManifest = manifest.filter((entry) => entry.path.startsWith('centre/'));
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    art = await buildCentre(source);
  });

  it('produces exactly the golden set of centre images', () => {
    const produced = Object.keys(art).map((name) => `centre/${name}.png`).sort();

    expect(produced).toEqual(centreManifest.map((entry) => entry.path).sort());
  });

  it('reproduces every centre PNG (1:1)', () => {
    const mismatches: string[] = [];

    for (const entry of centreManifest) {
      const name = entry.path.replace(/^centre\//, '').replace(/\.png$/, '');
      const png = art[name];

      if (!png || !isGoldenPng(png, join(GOLDEN_DIR, entry.path))) {
        mismatches.push(entry.path);
      }
    }

    expect(mismatches).toEqual([]);
  });
});
