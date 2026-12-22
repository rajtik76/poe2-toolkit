/** The skills window, on a sprite index that gives every sprite a size of its own. */

import type { RgbaImage, SpriteRef } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildSkillPanel, extractSkillPanel, skillPanelArt } from '../src/index';

const SIZES: Record<string, [number, number]> = {
  SkillPanelExpandGem: [840, 190],
  SkillPanelExpandDefault: [840, 80],
  SkillPanelExpandSockets: [840, 110],
  PanelTitleBar: [970, 124],
  InventoryPanelWeaponSwap1Normal: [49, 38],
  FourScrollbarTrack: [18, 32],
};

const source = (missing?: string) => ({
  resolveSprite: (name: string): Promise<SpriteRef | null> => {
    const [width, height] = SIZES[name.slice(name.lastIndexOf('/') + 1)] ?? [40, 68];

    return Promise.resolve(name.endsWith(missing ?? '-') ? null : { path: `${name}.dds`, top: 0, left: 0, width, height });
  },
  uiSprite: (): Promise<RgbaImage | null> => Promise.resolve({ width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 4]) }),
});

describe('buildSkillPanel', () => {
  it("takes the art's sizes off the sprite index and puts each piece at its measured place", async () => {
    const panel = await buildSkillPanel(source());

    expect([panel.width, panel.height]).toEqual([970, 1266]);
    expect(panel.row).toMatchObject({ width: 840, expanded: { height: 190 }, collapsed: { height: 80 }, commands: { height: 68, sockets: { height: 110 } } });
    // 64 px round (106, 39), a sprite's own size round its middle.
    expect(panel.row.icon).toMatchObject({ x: 74, y: 7, width: 64, height: 64, frame: { x: 86, y: 5, width: 40, height: 68 } });
    // Drawn smaller than its sprite, its shape kept.
    expect(panel.row.stat.weaponSets[1]).toMatchObject({ width: 31, height: 24 });
    expect(panel.scrollbar.width).toBe(18);
  });

  it('gives five support sockets a row, a collapsed one\'s closer together', async () => {
    const { expanded, collapsed } = (await buildSkillPanel(source())).sockets;

    expect(expanded.supports.map((socket) => socket.x)).toEqual([243, 361, 479, 598, 716]);
    expect(collapsed.supports).toHaveLength(5);
    expect(collapsed.supports[1]!.x - collapsed.supports[0]!.x).toBe(59);
  });

  it('names every sprite the patch lacks', async () => {
    await expect(buildSkillPanel(source('AuraFrame'))).rejects.toThrow("the skills window's art is not in the patch: Art/2DArt/UIImages/InGame/SkillPanel/AuraFrame");
  });
});

/** Every sprite name in a value, at any depth. */
function sprites(value: unknown): string[] {
  if (typeof value === 'string') {
    return value.startsWith('Art/') ? [value] : [];
  }

  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(sprites) : [];
}

describe('extractSkillPanel', () => {
  it('decodes every sprite the data names, and no other', async () => {
    const { data, icons } = await extractSkillPanel(source());

    expect(Object.keys(icons.icons).sort()).toEqual([...new Set(sprites(data))].map((name) => `${name}.png`).sort());
    expect(icons.report).toEqual({ packed: skillPanelArt().length, missing: 0, missingRefs: [] });
  });
});
