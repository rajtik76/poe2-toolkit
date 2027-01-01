/** `buildAtlasTreeGraphics` on a hand-built source: what gets packed under which key, and what a missing part does. */

import type { TableRow } from '@poe2-toolkit/ggpk';
import { decodePng } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import type { AtlasTreeExport } from '../../src/buildAtlasTree';
import { buildAtlasTreeGraphics } from '../../src/buildAtlasTreeGraphics';
import type { GraphicsSource } from '../../src/buildGraphics';

const SCREEN = 'Art/2DArt/UIImages/InGame/AtlasScreen/';
const PANEL = 'Art/2DArt/UIImages/InGame/WorldMap/';

const TREE = {
  atlasTrees: [
    { id: 'Atlas', root: 1, art: { root: 'Root/Atlas', background: 'BG/Atlas' } },
    { id: 'Breach', root: 10, art: { root: 'Root/Breach', background: 'BG/Breach' } },
  ],
  nodes: {
    1: { skill: 1, icon: 'Art/Blank.dds' },
    2: { skill: 2, icon: 'Art/Small.dds' },
    3: { skill: 3, icon: 'Art/Small.dds', isNotable: true },
    4: { skill: 4, icon: 'Art/Choice.dds', isKeystone: true, variantEffects: [{ effect: 20 }, { effect: 21 }] },
    5: { skill: 5, icon: 'Art/Small.dds' },
    10: { skill: 10, icon: 'Art/Blank.dds' },
  },
  skillOverrides: { 20: { icon: 'Art/A.dds' }, 21: { icon: 'Art/Lost.dds' } },
} as unknown as AtlasTreeExport;

const TABLES: Record<string, TableRow[]> = {
  PassiveSkillTreeUIArt: [{ Id: 'Character', PassiveFrame: 0 }, { Id: 'Atlas', Connection: 1, PassiveFrame: 1, NotableFrame: 2, KeystoneFrame: 3, JewelFrame: null }],
  PassiveSkillTreeConnectionArt: [{}, { Normal: 'Lines/n', Active: 'Lines/a', Mask: 'Lines/m' }],
  PassiveSkillTreeNodeFrameArt: ['C', 'P', 'N', 'K'].map((name) => ({ Normal: `${name}/n`, CanAllocate: `${name}/c`, Active: `${name}/a` })),
};

/** The picture of the lines: 1436 rows, the middle of each line opaque and as red as its orbit, the row above it green. */
const LINE_ROWS = [44, 1354, 1272, 1101, 946, 777, 597, 1184, 357, 116];

function lines(rows = LINE_ROWS): Picture {
  const width = 8;
  const rgba = new Uint8Array(width * 1436 * 4);

  rows.forEach((row, orbit) => {
    for (let x = 0; x < width - 1; x++) {
      rgba.set([0, 255, 0, 255], ((row - 1) * width + x) * 4);
      rgba.set([orbit, 0, 0, 255], (row * width + x) * 4);
    }
  });

  return { width, height: 1436, rgba };
}

interface Picture {
  width: number;
  height: number;
  rgba: Uint8Array;
}

/** Serves every picture but those in `lost`, each 2 x 2. */
function source(lost: string[], tables = TABLES, linesPicture = lines()): GraphicsSource {
  const serve = async (path: string): Promise<Picture | null> =>
    lost.includes(path) ? null : path.startsWith('Lines/') ? linesPicture : { width: 2, height: 2, rgba: new Uint8Array(16).fill(255) };

  return { table: async (name: string) => tables[name]!, file: async () => null, dds: serve, resolveSprite: async () => null, uiSprite: serve };
}

describe('buildAtlasTreeGraphics', () => {
  it('packs the icons by the kind of their node, an option\'s as its node\'s, and counts the one it cannot get', async () => {
    const { atlases, report } = await buildAtlasTreeGraphics(source(['Art/Lost.dds']), TREE);

    expect(Object.keys(atlases.skills.frames).sort()).toEqual([
      'keystoneActive:Art/A.dds', 'keystoneActive:Art/Choice.dds', 'normalActive:Art/Small.dds', 'notableActive:Art/Small.dds',
    ]);
    expect(report).toEqual({ skills: { packed: 4, missing: 1 } });
  });

  it('packs the frames under the keys of the character\'s tree, and a root for each tree', async () => {
    const { atlases } = await buildAtlasTreeGraphics(source([]), TREE);

    expect(Object.keys(atlases.frame.frames).sort()).toEqual([
      'KeystoneFrameAllocated', 'KeystoneFrameCanAllocate', 'KeystoneFrameUnallocated',
      'NotableFrameAllocated', 'NotableFrameCanAllocate', 'NotableFrameUnallocated',
      'PSSkillFrame', 'PSSkillFrameActive', 'PSSkillFrameHighlighted',
      'atlasRoot:Atlas', 'atlasRoot:Breach',
    ]);
  });

  it('packs the parts of the screen, and gives each background as a picture of its own', async () => {
    const { atlases, backgrounds } = await buildAtlasTreeGraphics(source([]), TREE);

    expect(Object.keys(atlases.ui.frames).sort()).toEqual([
      'atlasAreaLevel', 'atlasCounter', 'atlasOption:1', 'atlasOption:2', 'atlasPanel:Atlas', 'atlasPanel:Breach', 'atlasPanelBottom', 'atlasPanelMiddle', 'atlasPanelTop',
    ]);
    expect(Object.keys(backgrounds)).toEqual(['Atlas', 'Breach', 'tile']);
    expect(decodePng(backgrounds['Breach']!)).toMatchObject({ width: 2, height: 2 });
  });

  it('cuts across each line, unlit and lit with the shine where the mask is green, its middle in the middle', async () => {
    const { lines: { frames, png } } = (await buildAtlasTreeGraphics(source([]), TREE)).atlases;
    const sheet = decodePng(png);
    const pixel = (key: string, row: number): number[] => {
      const { x, y } = frames[key]!.frame;
      const at = ((y + row) * sheet.width + x + 3) * 4;

      return [...sheet.rgba.subarray(at, at + 4)];
    };

    expect(Object.keys(frames)).toHaveLength(20);
    expect(frames['LineConnectorNormal']!.frame).toMatchObject({ w: 4, h: 49 });
    expect([pixel('LineConnectorNormal', 24), pixel('Orbit7Active', 24), pixel('Orbit9Active', 23), pixel('Orbit9Active', 25)]).toEqual([
      [0, 0, 0, 255], [7, 0, 0, 255], [162, 255, 151, 255], [0, 0, 0, 0],
    ]);
  });

  it('fails when the lines are missing or lie elsewhere', async () => {
    await expect(buildAtlasTreeGraphics(source(['Lines/a']), TREE)).rejects.toThrow('the art of the lines is missing: Lines/a');
    await expect(buildAtlasTreeGraphics(source([], TABLES, lines([44])), TREE)).rejects.toThrow('Lines/n has no line on row 1354 (Orbit1)');
    await expect(buildAtlasTreeGraphics(source([], { ...TABLES, PassiveSkillTreeConnectionArt: [] }), TREE)).rejects.toThrow('has no row 1');
  });

  it('fails when a part of the fixed set is missing', async () => {
    await expect(buildAtlasTreeGraphics(source([`${SCREEN}AtlasPassivePointBackground`]), TREE)).rejects.toThrow(`not all there: ${SCREEN}AtlasPassivePointBackground`);
    await expect(buildAtlasTreeGraphics(source([`${PANEL}MapButtonBreach`]), TREE)).rejects.toThrow('MapButtonBreach');
    await expect(buildAtlasTreeGraphics(source([], { ...TABLES, PassiveSkillTreeUIArt: [] }), TREE)).rejects.toThrow('has no "Atlas" row');
  });
});
