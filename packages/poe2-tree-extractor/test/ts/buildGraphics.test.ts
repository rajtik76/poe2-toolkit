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

/** The atlases the golden data has; the jewel circles and the quest rewards are newer. */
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
    // With the default set of jewel circles alone: the CDN drops the bundles of an old patch, and this one's Abyss circles are gone.
    const { Default } = tree.jewelRadii.art;
    // Without the options of Traveller's Wisdom too: the golden atlas is from before them, and one more icon moves the others.
    const extra = new Set(tree.extraAttributeOptions.map(({ effect }) => String(effect)));
    const skillOverrides = Object.fromEntries(Object.entries(tree.skillOverrides).filter(([id]) => !extra.has(id)));
    atlases = (await buildGraphics(source, { ...tree, skillOverrides, jewelRadii: { ...tree.jewelRadii, art: { Default: Default! } } })).atlases;
  });

  it.each(ATLAS_NAMES)('reproduces the %s frame-map', (name) => {
    expect({ frames: atlases[name].frames }).toEqual(readJson(join(GOLDEN_DIR, 'assets', `${name}.json`)));
  });

  it('adds the icons of the notables Undying Hate puts in place of others: three, for its 25', () => {
    const older = new Set(wantedSkillIcons({ ...tree, jewelPassives: {} }).map(({ variant, icon }) => `${variant}:${icon}`));
    const added = wantedSkillIcons(tree).filter(({ variant, icon }) => !older.has(`${variant}:${icon}`));

    expect(added.map(({ variant, icon }) => [variant, /Abyss\w+NotableConverted/.test(icon)])).toEqual([['notable', true], ['notable', true], ['notable', true]]);
  });

  it("wants the icon of Traveller's Wisdom's options in the frame of an attribute node, one for the three", () => {
    const icons = new Set(tree.extraAttributeOptions.map(({ effect }) => tree.skillOverrides[effect]!['icon']));

    expect([...icons]).toEqual(['Art/2DArt/SkillIcons/passives/PathFinder/PathfinderAdditionalPoints.dds']);
    expect(wantedSkillIcons(tree)).toContainEqual({ variant: 'normal', icon: [...icons][0] });
  });

  it('packs what the quest rewards are drawn with: two frames in two states, the icons, the grey ones and the numbers', () => {
    const frames = atlases['quest-rewards'].frames;
    const sizes = (start: string): string[] => [...new Set(Object.entries(frames).filter(([key]) => key.startsWith(start)).map(([, { frame }]) => `${frame.w}x${frame.h}`))];
    const count = (start: string): number => Object.keys(frames).filter((key) => key.startsWith(start)).length;

    expect([count('QuestReward'), count('questRewardActive:'), count('questRewardInactive:'), count('questRewardNumber:')]).toEqual([4, 24, 17, 3]);
    expect([sizes('QuestReward'), sizes('questRewardActive:'), sizes('questRewardInactive:'), sizes('questRewardNumber:')]).toEqual([['180x180'], ['160x160'], ['160x160'], ['100x100']]);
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
