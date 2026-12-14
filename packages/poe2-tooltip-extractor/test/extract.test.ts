
import { iconFile } from '@poe2-toolkit/ggpk';
import type { RgbaImage } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import {
  buildAnointments, buildKeywords, buildStrings, buildTooltipIcons, extractTooltips, parseMarkupColours, parseMarkupImages, readMarkupColours,
  TOOLTIP_ART, UI_SETTINGS_PATH,
} from '../src/index.js';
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
  '  <Props id="MarkupImages">',
  '    <String id="support_context_spell"  value="Art/SupportContextTriggerSpell"/>',
  '    <String id="support_context_spell" value="Art/Spell"/>',
  '    <String id="support_context_attack" value="Art/Attack"/>',
  '    <String id="xbox_button_a" value="Controller/Button4"/>',
  '    <String id="take" value="Art/GamepadActions/Take.dds"/>',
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
  ClientStrings: [
    { Id: 'ItemDisplaySkillGemCastTime', Text: 'Cast Time' },
    { Id: 'ItemDescriptionGemQualityStatDivider', Text: '\r\n<white>{Additional Effects From Quality:}' },
    { Id: 'ItemDisplaySkillGemCastTimeValue' },
    { Id: 'Unrelated', Text: 'Not read' },
    { Text: 'No id' },
  ],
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

describe('readMarkupColours', () => {
  it("reads the colours from the patch's uisettings.xml", async () => {
    expect(await readMarkupColours(source())).toEqual(parseMarkupColours(XML));
  });
});

describe('parseMarkupImages', () => {
  it('reads the MarkupImages block, mark to image, a later entry winning, no controller button, nothing without the block', () => {
    expect(parseMarkupImages(XML)).toEqual({
      support_context_spell: 'Art/Spell',
      support_context_attack: 'Art/Attack',
      take: 'Art/GamepadActions/Take.dds',
    });
    expect(parseMarkupImages('<Props id="PathOfExile"/>')).toEqual({});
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

describe('buildStrings', () => {
  it('keeps the rows TOOLTIP_STRINGS names, keyed by id, line breaks as \\n', async () => {
    expect(await buildStrings(source())).toEqual({
      ItemDisplaySkillGemCastTime: 'Cast Time',
      ItemDescriptionGemQualityStatDivider: '\n<white>{Additional Effects From Quality:}',
    });
  });
});

describe('buildTooltipIcons', () => {
  it('decodes every header and the anointment icons, keyed by iconFile, and counts a missing one', async () => {
    const anointments = { Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' }, Fear: { name: 'Fear', icon: 'Art/Fear.dds' } };
    const result = await buildTooltipIcons(source([TOOLTIP_ART.passive.headers.jewel.left, 'Art/Fear.dds']), anointments);

    expect(result.report).toEqual({ packed: 28, missing: 2 });
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.passive.headers.notable.left));
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.gem.statLine));
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.pin.close));
    expect(Object.keys(result.icons)).toContain('Art/Ire.png');
  });
});

describe('extractTooltips', () => {
  it('bundles the colours, keywords, art and game texts with the icons', async () => {
    const { data, icons } = await extractTooltips(source());

    expect(data.colours.magic).toBe('#8888ff');
    expect(Object.keys(data.keywords)).toEqual(['Totem', 'Bare']);
    expect(data.art).toBe(TOOLTIP_ART);
    expect(Object.keys(data.anointments)).toEqual(['Ire', 'Fear']);
    expect(Object.keys(data.strings)).toEqual(['ItemDisplaySkillGemCastTime', 'ItemDescriptionGemQualityStatDivider']);
    expect(Object.keys(data.images)).toEqual(['support_context_spell', 'support_context_attack', 'take']);
    // The art, the three inline images (one a DDS file) and the two anointment icons.
    expect(icons.report).toEqual({ packed: 33, missing: 0 });
    expect(Object.keys(icons.icons)).toContain(iconFile('Art/Spell'));
    expect(Object.keys(icons.icons)).toContain(iconFile('Art/GamepadActions/Take.dds'));
  });

  it('throws when the patch has no uisettings.xml', async () => {
    await expect(extractTooltips(source([], {}))).rejects.toThrow(`${UI_SETTINGS_PATH} not found`);
  });
});
