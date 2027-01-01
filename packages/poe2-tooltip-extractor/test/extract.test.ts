
import { decodePng, iconFile } from '@poe2-toolkit/ggpk';
import type { RgbaImage } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import {
  buildAnointments, buildFrames, buildJewelRadii, buildKeywordItems, buildKeywords, buildStrings, buildTooltipIcons, extractTooltips, parseMarkupColours, parseMarkupImages, parseUiColours, readMarkupColours,
  SUPPORT_BOXES_SPRITE, TOOLTIP_ART, UI_SETTINGS_PATH,
} from '../src/index.js';
import type { TooltipSource } from '../src/index.js';

const XML = [
  '<Props id="PathOfExile">',
  '  <Colour id="crafted" value="0,96,191"/>',
  '  <Colour id="VeiledModAbyssHighlighted"  \tvalue="167,216,86"/>',
  '  <Colour id="VeiledModBreachHighlighted"  \tvalue="208,115,203"/>',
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
  { Id: 'ChaosOrb', Term: '', Definition: '', ItemReference: 0 },
  { Id: 'Mageblood', Term: '', ItemReference: 1 },
  { Id: 'Iconless', Term: '', ItemReference: 2 },
  { Id: 'Bare', Term: 'Bare' },
  { Id: 'Edict', Term: '[DNT-UNUSED] Edict Declaration', Definition: 'Unused.' },
  { Term: 'No id' },
];

const TABLES: Record<string, unknown[]> = {
  KeywordPopups: KEYWORDS,
  KeywordPopupItemReference: [{ BaseItemType: 0 }, { BaseItemType: 1, UniqueName: 0, ItemVisualIdentity: 2 }, { BaseItemType: 2, UniqueName: null }],
  Words: [{ Text: 'Mageblood' }],
  BlightCraftingItems: [
    { BaseItemType: 0, NameShort: 'Ire' },
    { BaseItemType: 1, NameShort: 'Fear' },
    { BaseItemType: 2, NameShort: 'Iconless' },
    { BaseItemType: null, NameShort: 'Baseless' },
  ],
  BaseItemTypes: [
    { Id: 'Metadata/Ire', Name: 'Diluted Liquid Ire', ItemVisualIdentity: 0 },
    { Name: 'Concentrated Liquid Fear', ItemVisualIdentity: 1 },
    { Name: 'Iconless', ItemVisualIdentity: null },
  ],
  ItemVisualIdentity: [{ DDSFile: 'Art/Ire.dds' }, { DDSFile: 'Art/Fear.dds' }, { DDSFile: 'Art/Belt.dds' }],
  ItemFrameType: [
    {
      Id: 'Currency', DoubleLine: false, HeaderSingle: 'ItemsHeaderCurrency', HeaderDouble: 'ItemsHeaderCurrency',
      Color: [170, 158, 130], Separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorCurrency',
    },
    {
      Id: 'Rare', DoubleLine: true, HeaderSingle: 'ItemsHeaderRareSingleLine', HeaderDouble: 'ItemsHeaderRare',
      Color: [255, 225, 87], Separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorRare',
    },
    // No double header of its own: the single one stands in.
    { Id: 'Bare', HeaderSingle: 'ItemsHeaderBare', Separator: 'Art/Sep', Color: [1, 2, 3] },
    { Id: 'Headless', Separator: 'Art/Sep', Color: [1, 2, 3] },
    { Id: 'Lineless', HeaderSingle: 'ItemsHeaderBare', Color: [1, 2, 3] },
    { Id: 'Colourless', HeaderSingle: 'ItemsHeaderBare', Separator: 'Art/Sep' },
    { HeaderSingle: 'ItemsHeaderBare', Separator: 'Art/Sep', Color: [1, 2, 3] },
    // Header art the patch does not have (PoE1's divination card).
    { Id: 'DivinationCard', HeaderSingle: 'ItemsHeaderDivinationCardFrame', Separator: 'Art/Sep', Color: [1, 2, 3] },
  ],
  ClientStrings: [
    { Id: 'ItemDisplaySkillGemCastTime', Text: 'Cast Time' },
    { Id: 'ItemDescriptionGemQualityStatDivider', Text: '\r\n<white>{Additional Effects From Quality:}' },
    { Id: 'ItemDisplaySkillGemCastTimeValue' },
    { Id: 'Unrelated', Text: 'Not read' },
    { Text: 'No id' },
    { Id: 'JewelRadiusSmall', Text: 'Small' },
    { Id: 'JewelRadiusVeryLarge', Text: 'Very Large' },
  ],
  PassiveJewelRadii: [{ ID: 'Small', Radius: 1000 }, { ID: 'VeryLarge', Radius: 1500 }],
  // The second table holds a granted skill's text; an id the first has keeps the first's.
  ClientStrings2: [
    { Id: 'ItemDisplayGrantsSkillModified', Text: 'Level {1} {0} (Max Level {2})' },
    { Id: 'ItemDisplaySkillGemCastTime', Text: 'Shadowed' },
  ],
};

const PIXEL: RgbaImage = { width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 255]) };

function source(missing: string[] = [], files: Record<string, string> = { [UI_SETTINGS_PATH]: XML }): TooltipSource {
  return {
    table: async (name) => (TABLES[name] ?? []) as Record<string, unknown>[],
    file: async (path) => (path in files ? new Uint8Array(Buffer.from(files[path]!, 'utf16le')) : null),
    dds: async (path) => (missing.includes(path) ? null : PIXEL),
    resolveSprite: async (name) => (missing.includes(name) ? null : { path: name, top: 0, left: 0, width: 1, height: 1 }),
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

describe('parseUiColours', () => {
  it("reads the colours tooltips use from outside the block alone, none where the file has none", () => {
    expect(parseUiColours(XML)).toEqual({ VeiledModAbyssHighlighted: '#a7d856', VeiledModBreachHighlighted: '#d073cb' });
    expect(parseUiColours('<Props id="PathOfExile"/>')).toEqual({});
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

describe('buildKeywordItems', () => {
  it('names the item of a popup without a text, a unique by its own name and icon, and leaves out one without an icon', async () => {
    expect(await buildKeywordItems(source())).toEqual({
      ChaosOrb: { item: 'Metadata/Ire', icon: 'Art/Ire.dds' },
      Mageblood: { item: 'Mageblood', icon: 'Art/Belt.dds' },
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
  it('keeps the rows TOOLTIP_STRINGS names from both tables, keyed by id, line breaks as \\n', async () => {
    expect(await buildStrings(source())).toEqual({
      ItemDisplaySkillGemCastTime: 'Cast Time',
      ItemDescriptionGemQualityStatDivider: '\n<white>{Additional Effects From Quality:}',
      ItemDisplayGrantsSkillModified: 'Level {1} {0} (Max Level {2})',
    });
  });
});

const inGame = (stem: string) => ({
  left: `Art/2DArt/UIImages/InGame/${stem}Left`,
  middle: `Art/2DArt/UIImages/InGame/${stem}Middle`,
  right: `Art/2DArt/UIImages/InGame/${stem}Right`,
});

describe('buildFrames', () => {
  it("reads each frame's header art, separator and colour, keyed by id, leaving out one that lacks a part or its art", async () => {
    expect(await buildFrames(source(['Art/2DArt/UIImages/InGame/ItemsHeaderDivinationCardFrameMiddle']))).toEqual({
      Currency: {
        header: inGame('ItemsHeaderCurrency'),
        headerDouble: inGame('ItemsHeaderCurrency'),
        doubleLine: false,
        separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorCurrency',
        colour: '#aa9e82',
      },
      Rare: {
        header: inGame('ItemsHeaderRareSingleLine'),
        headerDouble: inGame('ItemsHeaderRare'),
        doubleLine: true,
        separator: 'Art/2DArt/UIImages/InGame/ItemsSeparatorRare',
        colour: '#ffe157',
      },
      Bare: { header: inGame('ItemsHeaderBare'), headerDouble: inGame('ItemsHeaderBare'), doubleLine: false, separator: 'Art/Sep', colour: '#010203' },
    });
  });
});

describe('buildTooltipIcons', () => {
  it('decodes every header and the anointment icons, keyed by iconFile, and counts a missing one', async () => {
    const anointments = { Ire: { name: 'Diluted Liquid Ire', icon: 'Art/Ire.dds' }, Fear: { name: 'Fear', icon: 'Art/Fear.dds' } };
    const result = await buildTooltipIcons(source([TOOLTIP_ART.passive.headers.jewel.left, 'Art/Fear.dds']), anointments);

    // 45 sprites (the frame, the two branch lines, the nine of the options and an item's four among them), the two boxes cut from one, and one anointment icon.
    expect(result.report).toEqual({ packed: 74, missing: 2, missingRefs: ['Art/Fear.dds', TOOLTIP_ART.passive.headers.jewel.left].sort() });
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.passive.headers.notable.left));
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.gem.statLine));
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.pin.close));
    expect(Object.keys(result.icons)).toContain('Art/Ire.png');
    expect(Object.keys(result.icons)).toContain(iconFile(TOOLTIP_ART.gem.border!));
  });

  it("cuts the support boxes' texture into its two halves, the tick's box on the left", async () => {
    // Four columns: red, green, blue, white.
    const both = { width: 4, height: 1, rgba: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]) };
    const boxes = { ...source(), uiSprite: async (name: string) => (name === SUPPORT_BOXES_SPRITE ? both : PIXEL) };
    const { icons } = await buildTooltipIcons(boxes, {});
    const box = TOOLTIP_ART.gem.supportBox!;

    expect([...decodePng(icons[iconFile(box.supportable)]!).rgba]).toEqual([255, 0, 0, 255, 0, 255, 0, 255]);
    expect([...decodePng(icons[iconFile(box.unsupportable)]!).rgba]).toEqual([0, 0, 255, 255, 255, 255, 255, 255]);
  });

  it('counts both boxes missing when the patch lacks their texture, and asks for none without box art', async () => {
    const box = TOOLTIP_ART.gem.supportBox!;

    expect((await buildTooltipIcons(source([SUPPORT_BOXES_SPRITE]), {})).report).toEqual({ packed: 72, missing: 2, missingRefs: [box.supportable, box.unsupportable].sort() });

    const { supportBox, ...gem } = TOOLTIP_ART.gem;
    const result = await buildTooltipIcons(source(), {}, { ...TOOLTIP_ART, gem });

    expect(supportBox).toBeDefined();
    expect(result.report).toEqual({ packed: 70, missing: 0, missingRefs: [] });
  });

  it('asks for the art of the options, and for none of an art written before it had them', async () => {
    const { options, ...art } = TOOLTIP_ART;

    expect(Object.keys((await buildTooltipIcons(source(), {})).icons)).toContain(iconFile(options!.numbersPicked[2]!));
    expect((await buildTooltipIcons(source(), {}, art)).report).toEqual({ packed: 41, missing: 0, missingRefs: [] });
  });

  it("asks for the art of an item's mods, and for none of an art written before it had them", async () => {
    const { item, ...art } = TOOLTIP_ART;

    expect(Object.keys((await buildTooltipIcons(source(), {})).icons)).toEqual(expect.arrayContaining(Object.values(item!).map(iconFile)));
    expect((await buildTooltipIcons(source(), {}, art)).report).toEqual({ packed: 68, missing: 0, missingRefs: [] });
  });

  it("asks for no 4K pin of an art written before it had one", async () => {
    const { pin4k, close4k, ...pin } = TOOLTIP_ART.pin;
    const result = await buildTooltipIcons(source(), {}, { ...TOOLTIP_ART, pin });

    expect([pin4k, close4k].every(Boolean)).toBe(true);
    expect(result.report).toEqual({ packed: 72, missing: 0, missingRefs: [] });
  });
});

describe('extractTooltips', () => {
  it('bundles the colours, keywords, art and game texts with the icons', async () => {
    // The divination card's header is not in the patch: its frame is left out, so none of its art is asked for.
    const { data, icons } = await extractTooltips(source(['Art/2DArt/UIImages/InGame/ItemsHeaderDivinationCardFrameLeft']));

    expect(data.colours).toMatchObject({ magic: '#8888ff', VeiledModAbyssHighlighted: '#a7d856' });
    expect(Object.keys(data.keywords)).toEqual(['Totem', 'Bare']);
    expect(Object.keys(data.keywordItems!)).toEqual(['ChaosOrb', 'Mageblood']);
    expect(data.art).toBe(TOOLTIP_ART);
    expect(Object.keys(data.anointments)).toEqual(['Ire', 'Fear']);
    expect(Object.keys(data.strings)).toEqual(['ItemDisplaySkillGemCastTime', 'ItemDescriptionGemQualityStatDivider', 'ItemDisplayGrantsSkillModified']);
    expect(Object.keys(data.images)).toEqual(['support_context_spell', 'support_context_attack', 'take']);
    expect(Object.keys(data.frames)).toEqual(['Currency', 'Rare', 'Bare']);
    // The art, the three inline images (one a DDS file), the two anointment icons, the gem frame, the box art (the two
    // branch lines and the two boxes cut from one sprite), and the frames' 3 + 6 + 3 header sprites and 3 separators.
    // ... and the icon of the unique a text names: the base's is an anointment's already.
    expect(icons.report).toEqual({ packed: 74 + 5 + 12 + 3 + 1, missing: 0, missingRefs: [] });
    expect(Object.keys(icons.icons)).toContain(iconFile('Art/2DArt/UIImages/InGame/ItemsHeaderCurrencyLeft'));
    expect(Object.keys(icons.icons)).toContain(iconFile('Art/Spell'));
    expect(Object.keys(icons.icons)).toContain(iconFile('Art/GamepadActions/Take.dds'));
  });

  it('throws when the patch has no uisettings.xml', async () => {
    await expect(extractTooltips(source([], {}))).rejects.toThrow(`${UI_SETTINGS_PATH} not found`);
  });
});

describe('buildJewelRadii', () => {
  it("names each size by the radius a jewel's mods give", async () => {
    expect(await buildJewelRadii(source())).toEqual({ 1000: 'Small', 1500: 'Very Large' });
    expect((await extractTooltips(source())).data.jewelRadii).toEqual({ 1000: 'Small', 1500: 'Very Large' });
  });

  it('throws for a size without a text', async () => {
    const nameless = { ...source(), table: async (name: string) => (name === 'PassiveJewelRadii' ? [{ ID: 'Huge', Radius: 9 }] : []) };

    await expect(buildJewelRadii(nameless)).rejects.toThrow('ClientStrings has no JewelRadiusHuge');
  });
});
