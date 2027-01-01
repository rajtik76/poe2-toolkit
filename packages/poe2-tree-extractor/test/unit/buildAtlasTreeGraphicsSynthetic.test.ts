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
  PassiveSkillTreeUIArt: [{ Id: 'Character', PassiveFrame: 0 }, { Id: 'Atlas', PassiveFrame: 1, NotableFrame: 2, KeystoneFrame: 3, JewelFrame: null }],
  PassiveSkillTreeNodeFrameArt: ['C', 'P', 'N', 'K'].map((name) => ({ Normal: `${name}/n`, CanAllocate: `${name}/c`, Active: `${name}/a` })),
};

/** Serves every picture but those in `lost`, each 2 x 2. */
function source(lost: string[], tables = TABLES): GraphicsSource {
  const serve = async (path: string): Promise<{ width: number; height: number; rgba: Uint8Array } | null> =>
    lost.includes(path) ? null : { width: 2, height: 2, rgba: new Uint8Array(16).fill(255) };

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
      'atlasAreaLevel', 'atlasCounter', 'atlasPanel:Atlas', 'atlasPanel:Breach', 'atlasPanelBottom', 'atlasPanelMiddle', 'atlasPanelTop',
    ]);
    expect(Object.keys(backgrounds)).toEqual(['Atlas', 'Breach', 'tile']);
    expect(decodePng(backgrounds['Breach']!)).toMatchObject({ width: 2, height: 2 });
  });

  it('fails when a part of the fixed set is missing', async () => {
    await expect(buildAtlasTreeGraphics(source([`${SCREEN}AtlasPassivePointBackground`]), TREE)).rejects.toThrow(`not all there: ${SCREEN}AtlasPassivePointBackground`);
    await expect(buildAtlasTreeGraphics(source([`${PANEL}MapButtonBreach`]), TREE)).rejects.toThrow('MapButtonBreach');
    await expect(buildAtlasTreeGraphics(source([], { ...TABLES, PassiveSkillTreeUIArt: [] }), TREE)).rejects.toThrow('has no "Atlas" row');
  });
});
