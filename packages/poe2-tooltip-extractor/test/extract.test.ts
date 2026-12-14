
import { iconFile } from '@poe2-toolkit/ggpk';
import type { RgbaImage } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildAnointments, buildKeywords, buildTooltipIcons, extractTooltips, parseMarkupColours, TOOLTIP_ART, UI_SETTINGS_PATH } from '../src/index.js';
import type { TooltipSource } from '../src/index.js';

const XML = [
  '<Props id="PathOfExile">',
  '  <Colour id="crafted" value="0,96,191"/>',
  '  <Props id="MarkupColours">',
  '    <Colour id="default"              value="127,127,127"/>',
  '    <Colour id="magic"  value="136, 136, 255"/>',
  '    <Colour id="nemesismodoutline"    value="220,255,40,0"/>',
  '    <Colour id="default" value="128,128,128"/>',
  '  </Props>',
  '</Props>',
].join('\r\n');

const KEYWORDS = [
  { Id: 'Totem', Term: 'Totems', Definition: 'Totems are [Allies|allied] constructs.\r\n\r\nShared limit.' },
  { Id: 'ChaosOrb', Term: '', Definition: '' },
  { Id: 'Bare', Term: 'Bare' },
  { Id: 'Edict', Term: '[DNT-UNUSED] Edict Declaration', Definition: 'Unused.' },
  { Term: 'No id' },
];

const TABLES: Record<string, unknown[]> = {
  KeywordPopups: KEYWORDS,
  BlightCraftingItems: [
    { BaseItemType: 0, NameShort: 'Ire' },
    { BaseItemType: 1, NameShort: 'Fear' },
    { BaseItemType: 2, NameShort: 'Iconless' },
    { BaseItemType: null, NameShort: 'Baseless' },
  ],
  BaseItemTypes: [
    { Name: 'Diluted Liquid Ire', ItemVisualIdentity: 0 },
    { Name: 'Concentrated Liquid Fear', ItemVisualIdentity: 1 },
    { Name: 'Iconless', ItemVisualIdentity: null },
  ],
  ItemVisualIdentity: [{ DDSFile: 'Art/Ire.dds' }, { DDSFile: 'Art/Fear.dds' }],
};

const PIXEL: RgbaImage = { width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 255]) };

function source(missing: string[] = [], files: Record<string, string> = { [UI_SETTINGS_PATH]: XML }): TooltipSource {
  return {
    table: async (name) => (TABLES[name] ?? []) as Record<string, unknown>[],
    file: async (path) => (path in files ? new Uint8Array(Buffer.from(files[path]!, 'utf16le')) : null),
    dds: async (path) => (missing.includes(path) ? null : PIXEL),
    resolveSprite: async () => null,
    uiSprite: async (name) => (missing.includes(name) ? null : PIXEL),
  };
}

describe('parseMarkupColours', () => {
  it('reads the MarkupColours block only, as hex, alpha last, a later entry winning', () => {
    expect(parseMarkupColours(XML)).toEqual({ default: '#808080', magic: '#8888ff', nemesismodoutline: '#ff2800dc' });
  });

  it('throws without the block', () => {
    expect(() => parseMarkupColours('<Props id="PathOfExile"/>')).toThrow('no MarkupColours block');
  });
});

describe('buildKeywords', () => {
  it('keeps released popups with a title, keyed by id, line breaks as \\n', async () => {
    expect(await buildKeywords(source())).toEqual({
      Totem: { term: 'Totems', definition: 'Totems are [Allies|allied] constructs.\n\nShared limit.' },
      Bare: { term: 'Bare', definition: '' },
    });
  });
});

describe('buildAnointments', () => {
  it('names each item by its base and gives its icon, keyed by the short name, leaving out one without an icon', async () => {
    expect(await buildAnointments(source())).toEqual({
      Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' },
      Fear: { name: 'Concentrated Liquid Fear', icon: 'Art/Fear.dds' },
    });
  });
});

describe('buildTooltipIcons', () => {
  it('decodes every header and the anointment icons, keyed by iconFile, and counts a missing one', async () => {
    const anointments = { Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' }, Fear: { name: 'Fear', icon: 'Art/Fear.dds' } };
    const result = await buildTooltipIcons(source([TOOLTIP_ART.passive.headers.jewel.left, 'Art/Fear.dds']), anointments);

    expect(result.report).toEqual({ packed: 15, missing: 2 });
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.passive.headers.notable.left));
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.pin.close));
    expect(Object.keys(result.icons)).toContain('Art/Ire.png');
  });
});

describe('extractTooltips', () => {
  it('bundles the colours, keywords and art with the icons', async () => {
    const { data, icons } = await extractTooltips(source());

    expect(data.colours.magic).toBe('#8888ff');
    expect(Object.keys(data.keywords)).toEqual(['Totem', 'Bare']);
    expect(data.art).toBe(TOOLTIP_ART);
    expect(Object.keys(data.anointments)).toEqual(['Ire', 'Fear']);
    expect(icons.report).toEqual({ packed: 17, missing: 0 });
  });

  it('throws when the patch has no uisettings.xml', async () => {
    await expect(extractTooltips(source([], {}))).rejects.toThrow(`${UI_SETTINGS_PATH} not found`);
  });
});
