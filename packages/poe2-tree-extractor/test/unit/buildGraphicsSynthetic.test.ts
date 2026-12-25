/** `buildGraphics` on a hand-built source: which icons, frames and mastery patterns get packed, what is reported missing, and that the packed pixels are the source's. */

import type { TableRow } from '@poe2-toolkit/ggpk';
import { decodePng } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildGraphics } from '../../src/buildGraphics';
import type { GraphicsSource } from '../../src/buildGraphics';
import type { TreeExport } from '../../src/buildTree';

type Image = { width: number; height: number; rgba: Uint8Array };

function solid(width: number, height: number, rgba: [number, number, number, number]): Image {
  const px = new Uint8Array(width * height * 4);

  for (let i = 0; i < px.length; i += 4) {
    px.set(rgba, i);
  }

  return { width, height, rgba: px };
}

const RED: [number, number, number, number] = [255, 0, 0, 255];
const GREEN: [number, number, number, number] = [0, 255, 0, 255];

function source(tables: Record<string, TableRow[]>, dds: Record<string, Image>, sprites: Record<string, Image>): GraphicsSource {
  return {
    table: async (name: string) => tables[name] ?? [],
    file: async () => null,
    dds: async (path: string) => dds[path] ?? null,
    resolveSprite: async () => null,
    uiSprite: async (path: string) => sprites[path] ?? null,
  };
}

function tree(): TreeExport {
  return {
    nodes: {
      1: { skill: 1, name: 'Plain', icon: 'Art/Plain.dds' },
      2: { skill: 2, name: 'Notable', icon: 'Art/Notable.dds', isNotable: true, activeEffectImage: 'Art/PatternA' },
      3: { skill: 3, name: 'Keystone', icon: 'Art/Keystone.dds', isKeystone: true },
      // The CDN lacks this icon.
      4: { skill: 4, name: 'Lost', icon: 'Art/Lost.dds', isNotable: true, activeEffectImage: 'Art/PatternA' },
      // A mastery and an ascendancy start are drawn as a pattern and a frame, so their icons are never packed.
      5: { skill: 5, name: 'Mastery', icon: 'Art/Mastery.dds', isMastery: true, activeEffectImage: 'Art/PatternB' },
      6: { skill: 6, name: 'Start', icon: 'Art/Start.dds', isAscendancyStart: true },
    },
    skillOverrides: { 100: { icon: 'Art/PlusStrength.dds' }, 101: { name: 'No icon' } },
    // An override whose base node is not on the tree asks for nothing; an export older than ascendancies has none.
    classes: [{ name: 'Witch', overridePairs: { 999: 77 } }],
    // Both sets share a sprite, and the CDN lacks one.
    jewelRadii: {
      art: {
        Default: { circles: ['Art/Circle', 'Art/Circle'], inverse: ['Art/Inverse', 'Art/Inverse'] },
        Vaal: { circles: ['Art/Lost', 'Art/Circle'], inverse: ['Art/Inverse', 'Art/Inverse'] },
      },
    },
  } as unknown as TreeExport;
}

const DDS = {
  'Art/Plain.dds': solid(4, 4, RED),
  'Art/Notable.dds': solid(6, 6, GREEN),
  'Art/Keystone.dds': solid(5, 5, RED),
  'Art/PlusStrength.dds': solid(3, 3, GREEN),
};

const TABLES = {
  PassiveSkillTreeUIArt: [
    { Id: 'Character', KeystoneFrame: 0, NotableFrame: 1, JewelFrame: null, PassiveFrame: 2 },
    { Id: 'Ascendancy', PassiveFrame: 3, NotableFrame: 99, AscendancyStart: 4 },
    { Id: 'Other', PassiveFrame: 0 },
  ],
  PassiveSkillTreeNodeFrameArt: [
    { Normal: 'Frame/K.n', CanAllocate: 'Frame/K.c', Active: 'Frame/K.a' },
    { Normal: 'Frame/N.n' },
    { Normal: 'Frame/P.n', CanAllocate: 'Frame/P.c.missing', Active: 'Frame/P.a' },
    { Normal: 'Frame/A.n', Active: 'Frame/A.a' },
    { Active: 'Frame/S.a' },
  ],
};

const SPRITES = {
  'Frame/K.n': solid(8, 8, RED),
  'Frame/K.c': solid(8, 8, GREEN),
  'Frame/K.a': solid(8, 8, RED),
  'Frame/N.n': solid(7, 7, GREEN),
  'Frame/P.n': solid(5, 5, RED),
  'Frame/P.a': solid(5, 5, GREEN),
  'Frame/A.n': solid(4, 4, RED),
  'Frame/A.a': solid(4, 4, GREEN),
  'Frame/S.a': solid(3, 3, RED),
  'Art/PatternA': solid(10, 10, GREEN),
  'Art/Circle': solid(9, 9, RED),
  'Art/Inverse': solid(9, 9, GREEN),
};

describe('buildGraphics', () => {
  it('packs each wanted icon under its frame variant and counts the ones the source cannot serve', async () => {
    const { atlases, report } = await buildGraphics(source(TABLES, DDS, SPRITES), tree());

    expect(Object.keys(atlases.skills.frames).sort()).toEqual([
      'keystoneActive:Art/Keystone.dds',
      'normalActive:Art/Plain.dds',
      'normalActive:Art/PlusStrength.dds',
      'notableActive:Art/Notable.dds',
    ]);
    expect(report.skills).toEqual({ packed: 4, missing: 1 });
  });

  it('copies the source pixels into the atlas', async () => {
    const { atlases } = await buildGraphics(source(TABLES, DDS, SPRITES), tree());
    const sheet = decodePng(atlases.skills.png);
    const { x, y, w, h } = atlases.skills.frames['notableActive:Art/Notable.dds']!.frame;
    const centre = ((y + (h >> 1)) * sheet.width + x + (w >> 1)) * 4;

    expect([w, h]).toEqual([6, 6]);
    expect([...sheet.rgba.subarray(centre, centre + 4)]).toEqual(GREEN);
  });

  it('packs the main-tree and ascendancy frames the table points at, skipping what it does not', async () => {
    const { atlases, report } = await buildGraphics(source(TABLES, DDS, SPRITES), tree());

    expect(Object.keys(atlases.frame.frames).sort()).toEqual([
      'AscendancyFrameNormalAllocated',
      'AscendancyFrameNormalUnallocated',
      'AscendancyStartNode',
      'KeystoneFrameAllocated',
      'KeystoneFrameCanAllocate',
      'KeystoneFrameUnallocated',
      'NotableFrameUnallocated',
      'PSSkillFrame',
      'PSSkillFrameActive',
    ]);
    expect(report.frames).toEqual({ packed: 9 });
  });

  it('packs a mastery pattern once however many nodes name it, and counts a missing one', async () => {
    const { atlases, report } = await buildGraphics(source(TABLES, DDS, SPRITES), tree());

    expect(Object.keys(atlases['mastery-effect-active'].frames)).toEqual(['masteryEffectActive:Art/PatternA.png']);
    expect(atlases['mastery-effect-active'].frames['masteryEffectActive:Art/PatternA.png']!.frame).toMatchObject({ w: 10, h: 10 });
    expect(report.masteryEffects).toEqual({ packed: 1, missing: 1 });
  });

  it('packs each sprite of the jewel circles once, and counts a missing one', async () => {
    const { atlases, report } = await buildGraphics(source(TABLES, DDS, SPRITES), tree());

    expect(Object.keys(atlases['jewel-radius'].frames).sort()).toEqual(['jewelRadius:Art/Circle', 'jewelRadius:Art/Inverse']);
    expect(report.jewelRadii).toEqual({ packed: 2, missing: 1 });
  });

  it('builds nothing from an export with no nodes and a source with no tables', async () => {
    const empty = { nodes: {}, skillOverrides: {}, classes: [], jewelRadii: { art: {} } } as unknown as TreeExport;
    const { atlases, report } = await buildGraphics(source({}, {}, {}), empty);

    expect(report).toEqual({
      skills: { packed: 0, missing: 0 },
      frames: { packed: 0 },
      masteryEffects: { packed: 0, missing: 0 },
      jewelRadii: { packed: 0, missing: 0 },
    });
    expect(atlases.skills.frames).toEqual({});
    expect(atlases.frame.frames).toEqual({});
  });
});
