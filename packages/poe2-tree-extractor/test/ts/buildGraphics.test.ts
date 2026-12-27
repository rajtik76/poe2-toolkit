/** The TypeScript `buildGraphics` must reproduce the golden atlases exactly: the frame-maps structurally, and every atlas PNG byte for byte (pinned by SHA-256 in `golden/png.sha256`). */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCdnSource } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildGraphics, wantedSkillIcons } from '../../src/buildGraphics';
import type {TreeAtlases} from '../../src/buildGraphics';
import { buildTree } from '../../src/buildTree';
import type { TreeExport } from '../../src/buildTree';
import { parseShaManifest, readJson  } from '../helpers';
import type {ManifestEntry} from '../helpers';
import { CACHE_DIR, GOLDEN_DIR, PATCH, TABLES_DIR, goldenArtAvailable, inputsAvailable } from '../pipeline';

/** The atlases the golden data has; the jewel circles are newer. */
const ATLAS_NAMES: (keyof TreeAtlases)[] = ['skills', 'frame', 'mastery-effect-active'];

const sha = (buf: Uint8Array): string => createHash('sha256').update(buf).digest('hex');

describe.skipIf(!inputsAvailable() || !goldenArtAvailable())('buildGraphics reproduces the golden atlases', () => {
  let atlases: TreeAtlases;
  let manifest: ManifestEntry[];
  let tree: TreeExport;

  beforeAll(async () => {
    manifest = parseShaManifest(readFileSync(join(GOLDEN_DIR, 'png.sha256'), 'utf8'));
    const source = await createCdnSource({ patch: PATCH, cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    tree = await buildTree(source);
    // Without the notables of a jewel, which are newer than the golden data (below), and with the default set alone: the CDN drops the bundles of an old patch, and this one's Abyss circles are gone.
    const { Default } = tree.jewelRadii.art;
    atlases = (await buildGraphics(source, { ...tree, jewelPassives: {}, jewelRadii: { ...tree.jewelRadii, art: { Default: Default! } } })).atlases;
  });

  it.each(ATLAS_NAMES)('reproduces the %s frame-map', (name) => {
    expect({ frames: atlases[name].frames }).toEqual(readJson(join(GOLDEN_DIR, 'assets', `${name}.json`)));
  });

  it('adds the icons of the notables Undying Hate puts in place of others: three, for its 25', () => {
    const older = new Set(wantedSkillIcons({ ...tree, jewelPassives: {} }).map(({ variant, icon }) => `${variant}:${icon}`));
    const added = wantedSkillIcons(tree).filter(({ variant, icon }) => !older.has(`${variant}:${icon}`));

    expect(added.map(({ variant, icon }) => [variant, /Abyss\w+NotableConverted/.test(icon)])).toEqual([['notable', true], ['notable', true], ['notable', true]]);
  });

  it('packs the circle and the ring edge of a jewel', () => {
    const sprite = 'jewelRadius:Art/2DArt/UIImages/InGame/PassiveSkillScreenJewelCircle1';

    expect(Object.entries(atlases['jewel-radius'].frames).map(([key, { frame }]) => [key, frame.w, frame.h])).toEqual([[sprite, 512, 512], [`${sprite}inverse`, 512, 512]]);
  });

  it.each(ATLAS_NAMES)('reproduces the %s atlas PNG byte for byte (1:1)', (name) => {
    const expected = manifest.find((entry) => entry.path === `assets/${name}.png`)?.sha256;

    expect(sha(atlases[name].png)).toBe(expected);
  });
});
