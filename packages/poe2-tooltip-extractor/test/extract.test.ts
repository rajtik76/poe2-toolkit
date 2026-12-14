
import { iconFile } from '@poe2-toolkit/ggpk';
import type { RgbaImage } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildKeywords, buildTooltipIcons, extractTooltips, parseMarkupColours, TOOLTIP_ART, UI_SETTINGS_PATH } from '../src/index.js';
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

const PIXEL: RgbaImage = { width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 255]) };

function source(missing: string[] = [], files: Record<string, string> = { [UI_SETTINGS_PATH]: XML }): TooltipSource {
  return {
    table: async (name) => (name === 'KeywordPopups' ? KEYWORDS : []),
    file: async (path) => (path in files ? new Uint8Array(Buffer.from(files[path]!, 'utf16le')) : null),
    dds: async () => null,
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

describe('buildTooltipIcons', () => {
  it('decodes every header and the separator, keyed by iconFile, and counts a missing one', async () => {
    const result = await buildTooltipIcons(source([TOOLTIP_ART.passive.headers.jewel.left]));

    expect(result.report).toEqual({ packed: 12, missing: 1 });
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.passive.separator));
  });
});

describe('extractTooltips', () => {
  it('bundles the colours, keywords and art with the icons', async () => {
    const { data, icons } = await extractTooltips(source());

    expect(data.colours.magic).toBe('#8888ff');
    expect(Object.keys(data.keywords)).toEqual(['Totem', 'Bare']);
    expect(data.art).toBe(TOOLTIP_ART);
    expect(icons.report).toEqual({ packed: 13, missing: 0 });
  });

  it('throws when the patch has no uisettings.xml', async () => {
    await expect(extractTooltips(source([], {}))).rejects.toThrow(`${UI_SETTINGS_PATH} not found`);
  });
});
