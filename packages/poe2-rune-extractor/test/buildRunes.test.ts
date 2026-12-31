/** Self-contained unit tests: the rune build is exercised against a small in-memory {@link GgpkSource} - tables plus a minimal UTF-16 `.csd` - so the suite needs no network or local GGPK extract. */

import type { GgpkSource, RgbaImage, TableRow } from '@poe2-toolkit/ggpk';
import { renderBlock, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { describe, expect, it } from 'vitest';

import { buildRuneIcons, buildSocketArtIcons } from '../src/buildIcons';
import { buildRuneDescriptions, buildRunes, DEFAULT_SOCKET_ART } from '../src/buildRunes';
import { buildSocketIcons } from '../src/buildSockets';

import { extractRunes } from '../src/index';

const SOCKET_DDS = {
  'ui/rune-socket.png': 'art/textures/interface/2d/2dart/uiimages/ingame/runesocketfilled.dds',
  'ui/soul-core-socket.png': 'art/textures/interface/2d/2dart/uiimages/ingame/soulcoressocketfilled.dds',
  'ui/socket-empty.png': 'art/textures/interface/2d/2dart/uiimages/ingame/soulcoressocketempty.dds',
};

/** The id the tables give a base of that name: the key of its rune. */
const idOf = (name: string): string => `Metadata/Items/SoulCores/${name.replace(/[^A-Za-z]/g, '')}`;

/** Minimal tables: a levelled core, a level-0 core, a [DNT] placeholder, an art-less core, a helmet rune with a bonded effect, and an unused [DNT-Unused] rune. */
const TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [
    { Id: 'Metadata/Items/SoulCores/IronSoulCore', Name: 'Iron Soul Core', ItemVisualIdentity: 0, FlavourText: 0 },
    { Id: 'Metadata/Items/SoulCores/BodySoulCore', Name: 'Body Soul Core', ItemVisualIdentity: 1, FlavourText: 9 },
    { Id: 'Metadata/Items/SoulCores/DevCoreDNT', Name: 'Dev Core [DNT]', ItemVisualIdentity: 2 },
    { Id: 'Metadata/Items/SoulCores/DualSoulCore', Name: 'Dual Soul Core', ItemVisualIdentity: null },
    { Id: 'Metadata/Items/SoulCores/RuneofMemory', Name: 'Rune of Memory ', ItemVisualIdentity: null },
    { Id: 'Metadata/Items/SoulCores/DNTUnusedRuneofChance', Name: '[DNT-Unused] Rune of Chance', ItemVisualIdentity: null },
    { Id: 'Metadata/Items/SoulCores/BareRune', Name: 'Bare Rune', ItemVisualIdentity: 9, FlavourText: 1 },
    { Id: 'Metadata/Items/SoulCores/OddRune', Name: 'Odd Rune', ItemVisualIdentity: null },
    // Idols with no socket art of their own: one with its colour tag, one with none (a tag with no id is skipped).
    { Id: 'Metadata/Items/SoulCores/VividIdol', Name: 'Vivid Idol', Tags: [0, 1] },
    { Id: 'Metadata/Items/SoulCores/CarvedIdol', Name: 'Carved Idol', Tags: [0, 2] },
    { Id: 'Metadata/Items/SoulCores/WarpingRune', Name: 'Warping Rune' },
  ],
  ItemVisualIdentity: [
    { DDSFile: 'Art/2DItems/SoulCores/iron.dds' },
    { DDSFile: 'Art/2DItems/SoulCores/body.dds' },
    { DDSFile: 'Art/2DItems/SoulCores/dev.dds' },
  ],
  SoulCores: [
    // Goes in uniques, jewellery and corrupted items; the others go in none.
    { BaseItemType: 0, RequiredLevel: 12, Type: 0, Limit: 0, CanSocketInUniqueItems: true, CanSocketInJewellery: true, CanSocketInCorruptedSanctified: true, CanSocketInMartialArtistSlots: true },
    { BaseItemType: 1, RequiredLevel: 0, Type: 0, Limit: null, IsSocketBound: true },
    { BaseItemType: 2, RequiredLevel: 5 },
    // A unique augment: its own description (ClientStrings2), a limit with a text, no currency row.
    { BaseItemType: 3, RequiredLevel: 20, Type: 1, Limit: 1, Description: 0, ExtraDescription: 1 },
    { BaseItemType: 4, RequiredLevel: 50 },
    { BaseItemType: 5, RequiredLevel: 1 },
    { BaseItemType: null },
    // No stat rows, no level, and art that does not resolve.
    { BaseItemType: 6 },
    { BaseItemType: 7 },
    { BaseItemType: 8, Type: 2 },
    { BaseItemType: 9, Type: 2 },
    { BaseItemType: 10 },
  ],
  FlavourText: [{ Text: 'It reached out a long, horrific limb,\r\nand touched it. ' }, { Text: '' }],
  SoulCoreTypes: [{ Id: 'SoulCore', Name: '[SoulCore|Soul Core]', EffectStat: 0 }, { Id: 'Rune', Name: 'Rune' }, { Id: 'Idol', Name: '[Idol]', EffectStat: null }],
  Tags: [{ Id: 'idol' }, { Id: 'vivid_idol' }, {}, { Id: 'soul' }],
  SoulCoreLimits: [
    { Id: 'GenericLimit1', Limit: 1, Text: '' },
    // No Id: an empty one.
    { Limit: 2, Text: '{0} [Ancient|Ancient Augment]' },
  ],
  ClientStrings2: [
    { Text: 'Place into an empty [Augment] Socket in an Armour. ' },
    { Text: 'Forged by the Passion of Aldur' },
  ],
  CurrencyItems: [
    { BaseItemType: 0, StackSize: 10, Description: 'Place into an empty [Augment] Socket in any Equipment.' },
    // No description of its own: the field stays null, the game's generic text is the tooltip's call.
    { BaseItemType: 1, StackSize: 10, Description: '' },
    { BaseItemType: 4, StackSize: 1, Description: 'Place into a Helmet.' },
    { BaseItemType: null, StackSize: 5 },
  ],
  SoulCoreStatCategories: [
    // A flag past the enum (8) names none; 0 is WEAPON, the martial weapons.
    { Id: 'All', Display: 'All Equipment', ItemClassFlag: 8 },
    { Id: 'Martial Weapon', Display: '[Martial|Martial Weapon]', ItemClassFlag: 0 },
    // GGG leaves some displays empty; the slot then reads as the category id, and in the game as its item classes.
    { Id: 'Helmet', Display: '', TargetItemClasses: [0, 1, 9] },
    // No display and no item classes: the id in both.
    { Id: 'Trap', Display: '' },
  ],
  // A class with neither id nor name is left out of both.
  ItemClasses: [{ Id: 'Helmet', Name: 'Helmets' }, {}],
  // The art in a socket holding the augment: the iron core's; a row without a base or art is skipped.
  CustomSocketArt: [
    { BaseItemType: 0, Art: 'Art/2DArt/UIImages/InGame/SoulCoresSocketFilled' },
    { BaseItemType: null, Art: 'Art/2DArt/UIImages/InGame/RuneSocketFilled' },
    { BaseItemType: 1, Art: '' },
  ],
  Stats: [{ Id: 'additional_dexterity', IsScalable: true }, { Id: 'experience_gain_+%' }, { Id: 'infusion_chance_%' }, { Id: 'warping_rune_add_item_tag_2' }],
  // A stat that gives the item a tag; a row without a stat or a tag is skipped.
  Expedition2WarpingRuneStatToTag: [{ Stat: 3, Tag: 3 }, { Stat: null, Tag: 3 }, { Stat: 0, Tag: null }],
  SoulCoreStats: [
    { SoulCore: 0, StatCategory: 0, Stats: [0], StatsValues: [9] },
    { SoulCore: 1, StatCategory: 1, Stats: [0], StatsValues: [4] },
    { SoulCore: 2, StatCategory: 0, Stats: [0], StatsValues: [3] },
    // Two stat-category rows on one core -> two slot-prefixed effect lines.
    { SoulCore: 3, StatCategory: 0, Stats: [0], StatsValues: [5] },
    { SoulCore: 3, StatCategory: 1, Stats: [0], StatsValues: [2] },
    // Dexterity is described after experience, so the lines come out experience first.
    { SoulCore: 4, StatCategory: 2, Stats: [0, 1], StatsValues: [1, 2], BondedStats: [2], BondedStatsValues: [12] },
    { SoulCore: 5, StatCategory: 0, Stats: [0], StatsValues: [1] },
    { SoulCore: null, StatCategory: 0, Stats: [0], StatsValues: [7] },
    // No category, a stat that does not resolve and a value missing: the line has no slot.
    { SoulCore: 8, StatCategory: null, Stats: [0, 99], StatsValues: [4] },
    { SoulCore: 8, StatCategory: 3, Stats: [0], StatsValues: [2] },
    // A warping rune: its tag in the helmet slot; at 0 in another slot, none there.
    { SoulCore: 11, StatCategory: 2, Stats: [3], StatsValues: [1] },
    { SoulCore: 11, StatCategory: 0, Stats: [3, 0], StatsValues: [0, 2] },
  ],
};

// A one-block stat-description file the engine can parse: any value renders
// "+{value} to Dexterity".
const CSD = [
  'description',
  '\t1 experience_gain_+%',
  '\t1',
  '\t\t# "{0}% increased Experience gain"',
  'description',
  '\t1 additional_dexterity',
  '\t1',
  '\t\t# "+{0} to Dexterity"',
  'description',
  '\t1 infusion_chance_%',
  '\t1',
  '\t\t# "{0}% chance to gain an\\nadditional Infusion"',
  '',
].join('\n');

function fakeSource(
  csd: string | null = CSD,
  images: Record<string, RgbaImage | null> = {},
): GgpkSource & { dds(path: string): Promise<RgbaImage | null>; uiSprite(name: string): Promise<RgbaImage | null> } {
  return {
    uiSprite: (name: string) => Promise.resolve(images[name] ?? null),
    table: (name: string) => Promise.resolve(TABLES[name] ?? []),
    file: (path: string) =>
      Promise.resolve(
        csd !== null && path === 'data/statdescriptions/stat_descriptions.csd'
          ? new Uint8Array(Buffer.from(csd, 'utf16le'))
          : null,
      ),
    dds: (path: string) => Promise.resolve(images[path] ?? null),
  };
}

const px = (): RgbaImage => ({ width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 4]) });

describe('buildRunes', () => {
  it('renders effect lines prefixed with the equipment slot and maps the base icon', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Iron Soul Core')]).toEqual({
      name: 'Iron Soul Core',
      levelRequirement: 12,
      effects: ['All Equipment: +9 to Dexterity'],
      effectsMarkup: ['All Equipment: +9 to Dexterity'],
      bonded: [],
      bondedMarkup: [],
      effectStats: [{ slot: 'All Equipment', stats: [{ stat: 'additional_dexterity', value: 9 }] }],
      bondedStats: [],
      slotClasses: { 'All Equipment': [] },
      slotFlags: { 'All Equipment': null },
      slotIds: { 'All Equipment': 'All' },
      icon: 'Art/2DItems/SoulCores/iron.dds',
      socketArt: 'Art/2DArt/UIImages/InGame/SoulCoresSocketFilled',
      socketArtShown: 'Art/2DArt/UIImages/InGame/SoulCoresSocketFilled',
      type: 'Soul Core',
      typeMarkup: '[SoulCore|Soul Core]',
      effectStat: 'additional_dexterity',
      limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' },
      stackSize: 10,
      description: 'Place into an empty Augment Socket in any Equipment.',
      descriptionMarkup: 'Place into an empty [Augment] Socket in any Equipment.',
      extraDescription: null,
      flavourText: 'It reached out a long, horrific limb,\nand touched it.',
      socketBound: false,
      canSocketInUniqueItems: true,
      canSocketInJewellery: true,
      canSocketInCorruptedSanctified: true,
      canSocketInMartialArtistSlots: true,
    });
  });

  it('throws for tables decoded before the Martial Artist slots were read', async () => {
    const source = fakeSource();

    await expect(buildRunes({ ...source, table: (name) => (name === 'SoulCores' ? Promise.resolve([{ BaseItemType: 0 }]) : source.table(name)) })).rejects.toThrow(
      'SoulCores has no CanSocketInMartialArtistSlots column: decode the tables again',
    );
  });

  it("shows in a socket its own art, else its kind's: a rune's, a soul core's, an idol's by its colour tag, or none", async () => {
    const runes = await buildRunes(fakeSource());
    const shown = (name: string) => runes[idOf(name)]?.socketArtShown;

    expect(shown('Iron Soul Core')).toBe('Art/2DArt/UIImages/InGame/SoulCoresSocketFilled');
    // Its row has no art: the soul core's.
    expect([runes[idOf('Body Soul Core')]?.socketArt, shown('Body Soul Core')]).toEqual([null, DEFAULT_SOCKET_ART.SoulCore]);
    expect(shown('Dual Soul Core')).toBe(DEFAULT_SOCKET_ART.Rune);
    expect(shown('Vivid Idol')).toBe(DEFAULT_SOCKET_ART.vivid_idol);
    // No kind, or an idol of no colour tag: none.
    expect([shown('Bare Rune'), shown('Carved Idol')]).toEqual([null, null]);
  });

  it("labels a slot with no display by its category id, and in the game's lines by its item classes, in description order, with bonded effects and no type", async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Rune of Memory')]).toEqual({
      name: 'Rune of Memory',
      levelRequirement: 50,
      effects: ['Helmet: 2% increased Experience gain', 'Helmet: +1 to Dexterity'],
      effectsMarkup: ['Helmets: 2% increased Experience gain', 'Helmets: +1 to Dexterity'],
      bonded: ['Helmet: 12% chance to gain an\nadditional Infusion'],
      bondedMarkup: ['Helmets: 12% chance to gain an\nadditional Infusion'],
      // The stats in the row's order, the lines in the description file's.
      effectStats: [{ slot: 'Helmets', stats: [{ stat: 'additional_dexterity', value: 1 }, { stat: 'experience_gain_+%', value: 2 }] }],
      bondedStats: [{ slot: 'Helmets', stats: [{ stat: 'infusion_chance_%', value: 12 }] }],
      slotClasses: { Helmets: ['Helmet'] },
      slotFlags: { Helmets: null },
      slotIds: { Helmets: 'Helmet' },
      icon: null,
      socketArt: null,
      socketArtShown: null,
      type: null,
      effectStat: null,
      limit: null,
      stackSize: 1,
      description: 'Place into a Helmet.',
      extraDescription: null,
      flavourText: null,
      socketBound: false,
      canSocketInUniqueItems: false,
      canSocketInJewellery: false,
      canSocketInCorruptedSanctified: false,
      canSocketInMartialArtistSlots: false,
    });
  });

  it('gives a slot with bonded stats only no entry in effectStats', async () => {
    // Rune of Memory with a second category that has bonded effects and no effects of its own.
    const tables: Record<string, TableRow[]> = {
      ...TABLES,
      SoulCoreStats: [...TABLES.SoulCoreStats!, { SoulCore: 4, StatCategory: 1, Stats: [], StatsValues: [], BondedStats: [0], BondedStatsValues: [3] }],
    };
    const source = { ...fakeSource(), table: (name: string) => Promise.resolve(tables[name] ?? []) };
    const rune = (await buildRunes(source))[idOf('Rune of Memory')]!;

    expect(rune.effectStats.map(({ slot }) => slot)).toEqual(['Helmets']);
    expect(rune.bondedStats).toEqual([
      { slot: 'Helmets', stats: [{ stat: 'infusion_chance_%', value: 12 }] },
      { slot: 'Martial Weapon', stats: [{ stat: 'additional_dexterity', value: 3 }] },
    ]);
  });

  it('leaves out a stat the table does not have, the next one keeping its own value', async () => {
    const tables: Record<string, TableRow[]> = { ...TABLES, SoulCoreStats: [{ SoulCore: 4, StatCategory: 2, Stats: [99, 0], StatsValues: [7, 1] }] };
    const rune = (await buildRunes({ ...fakeSource(), table: (name: string) => Promise.resolve(tables[name] ?? []) }))[idOf('Rune of Memory')]!;

    expect(rune.effectStats).toEqual([{ slot: 'Helmets', stats: [{ stat: 'additional_dexterity', value: 1 }] }]);
  });

  it('marks a stat the game never scales, and throws on a Stats table without the column', async () => {
    const withStats = (Stats: TableRow[]) => ({ ...fakeSource(), table: (name: string) => Promise.resolve(name === 'Stats' ? Stats : (TABLES[name] ?? [])) });
    const [first, ...rest] = TABLES.Stats!;
    const rune = (await buildRunes(withStats([{ ...first, IsScalable: false }, ...rest])))[idOf('Rune of Memory')]!;

    expect(rune.effectStats[0]!.stats).toEqual([{ stat: 'additional_dexterity', value: 1, scalable: false }, { stat: 'experience_gain_+%', value: 2 }]);
    await expect(buildRunes(withStats([{ Id: 'additional_dexterity' }]))).rejects.toThrow('Stats has no IsScalable column: decode the tables again');
  });

  it('treats RequiredLevel 0 as null and strips bbcode from the slot', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Body Soul Core')]).toMatchObject({
      levelRequirement: null,
      effects: ['Martial Weapon: +4 to Dexterity'],
    });
  });

  it('keeps the keyword links of a slot in effectsMarkup', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Body Soul Core')]).toMatchObject({
      effectsMarkup: ['[Martial|Martial Weapon]: +4 to Dexterity'],
      description: null,
      stackSize: 10,
      // Its flavour text row does not resolve.
      flavourText: null,
      socketBound: true,
    });
    expect(runes[idOf('Iron Soul Core')]?.effectsMarkup).toEqual(runes[idOf('Iron Soul Core')]?.effects);
  });

  it("reads a unique augment's own description, extra description and limit text", async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Dual Soul Core')]).toMatchObject({
      type: 'Rune',
      limit: { id: '', shared: true, count: 2, label: '2 Ancient Augment', labelMarkup: '2 [Ancient|Ancient Augment]' },
      stackSize: null,
      description: 'Place into an empty Augment Socket in an Armour.',
      descriptionMarkup: 'Place into an empty [Augment] Socket in an Armour.',
      extraDescription: 'Forged by the Passion of Aldur',
      effectsMarkup: ['All Equipment: +5 to Dexterity', '[Martial|Martial Weapon]: +2 to Dexterity'],
    });
    expect(runes[idOf('Dual Soul Core')]).not.toHaveProperty('extraDescriptionMarkup');
  });



  it('groups several stat categories on one core into separate prefixed lines', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Dual Soul Core')]).toMatchObject({
      levelRequirement: 20,
      effects: ['All Equipment: +5 to Dexterity', 'Martial Weapon: +2 to Dexterity'],
    });
  });

  it('gives the tags a warping rune gives its item, per slot, and no field to an augment that gives none', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Warping Rune')]?.itemTags).toEqual([{ slot: 'Helmets', tags: ['soul'] }]);
    expect(runes[idOf('Iron Soul Core')]).not.toHaveProperty('itemTags');
  });

  it('leaves the icon null for an art-less core', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Dual Soul Core')]?.icon).toBeNull();
  });

  it('keeps a core with no stats, level or art, and a line with no slot', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Bare Rune')]).toMatchObject({ levelRequirement: null, effects: [], bonded: [], icon: null, type: null, flavourText: null });
    expect(runes[idOf('Odd Rune')]).toMatchObject({
      effects: ['+4 to Dexterity', 'Trap: +2 to Dexterity'],
      effectsMarkup: ['+4 to Dexterity', 'Trap: +2 to Dexterity'],
      // The line with no slot names none.
      slotClasses: { Trap: [] },
    });
    expect(runes[idOf('Body Soul Core')]).toMatchObject({
      slotClasses: { 'Martial Weapon': [] },
      slotFlags: { 'Martial Weapon': 'WEAPON' },
      slotIds: { 'Martial Weapon': 'Martial Weapon' },
    });
  });

  it('skips [DNT] placeholder cores', async () => {
    const runes = await buildRunes(fakeSource());

    expect(runes[idOf('Dev Core [DNT]')]).toBeUndefined();
    expect(runes[idOf('[DNT-Unused] Rune of Chance')]).toBeUndefined();
  });

  it('throws when the stat-description file is absent, and reads it again on the next call', async () => {
    let csd: string | null = null;
    const source: GgpkSource = { ...fakeSource(), file: () => Promise.resolve(csd === null ? null : new Uint8Array(Buffer.from(csd, 'utf16le'))) };

    await expect(buildRunes(source)).rejects.toThrow('stat descriptions not found');
    csd = CSD;
    await expect(buildRunes(source)).resolves.toHaveProperty([idOf('Iron Soul Core')]);
  });
});

describe('buildRuneDescriptions', () => {
  it('keeps the blocks of the stats the augments grant, so an item writes them at their sum', async () => {
    const source = fakeSource();
    const descriptions = await buildRuneDescriptions(source, await buildRunes(source));

    expect(Object.keys(descriptions.stats)).toEqual(expect.arrayContaining(['additional_dexterity', 'infusion_chance_%']));
    expect(renderBlock(statIndexOf(descriptions), ['additional_dexterity'], [18], { markup: true }).lines).toEqual(['+18 to Dexterity']);
  });
});

describe('buildRuneIcons', () => {
  it('decodes distinct rune icons to PNG paths and reports misses', async () => {
    const source = fakeSource(CSD, { 'Art/2DItems/SoulCores/iron.dds': px() });
    const data = await buildRunes(source);
    const { icons, report } = await buildRuneIcons(source, data);

    expect(Object.keys(icons)).toContain('Art/2DItems/SoulCores/iron.png');
    expect(report.packed).toBe(1);
    expect(report.missing).toBe(1); // body.dds has no decoded image here (Dual core has no icon)
  });

  it('decodes the art drawn in a socket holding an augment, keyed by its sprite name', async () => {
    const source = fakeSource(CSD, { 'Art/2DArt/UIImages/InGame/SoulCoresSocketFilled': px() });
    const { icons, report } = await buildSocketArtIcons(source, await buildRunes(source));

    expect(Object.keys(icons)).toEqual(['Art/2DArt/UIImages/InGame/SoulCoresSocketFilled.png']);
    // The rune's and the vivid idol's defaults have no image here; the soul core's is decoded once.
    expect(report).toMatchObject({ packed: 1, missing: 2 });
  });
});

describe('buildSocketIcons', () => {
  it('decodes the socket textures to stable logical PNG paths', async () => {
    const source = fakeSource(CSD, {
      [SOCKET_DDS['ui/rune-socket.png']]: px(),
      [SOCKET_DDS['ui/soul-core-socket.png']]: px(),
      [SOCKET_DDS['ui/socket-empty.png']]: px(),
    });
    const { icons, report } = await buildSocketIcons(source);

    expect(Object.keys(icons).sort()).toEqual([
      'ui/rune-socket.png',
      'ui/socket-empty.png',
      'ui/soul-core-socket.png',
    ]);
    expect(report).toEqual({ packed: 3, missing: 0, missingRefs: [] });
  });

  it('skips and counts a missing socket texture instead of substituting', async () => {
    const source = fakeSource(CSD, { [SOCKET_DDS['ui/socket-empty.png']]: px() });
    const { icons, report } = await buildSocketIcons(source);

    expect(Object.keys(icons)).toEqual(['ui/socket-empty.png']);
    expect(report).toEqual({ packed: 1, missing: 2, missingRefs: [SOCKET_DDS['ui/rune-socket.png'], SOCKET_DDS['ui/soul-core-socket.png']].sort() });
  });
});

describe('extractRunes', () => {
  it('returns data plus rune and socket icons in one pass', async () => {
    const source = fakeSource(CSD, {
      'Art/2DItems/SoulCores/iron.dds': px(),
      [SOCKET_DDS['ui/rune-socket.png']]: px(),
      [SOCKET_DDS['ui/soul-core-socket.png']]: px(),
      [SOCKET_DDS['ui/socket-empty.png']]: px(),
    });
    const bundle = await extractRunes({
      ...source,
      resolveSprite: () => Promise.resolve(null),
      uiSprite: () => Promise.resolve(null),
    });

    expect(Object.keys(bundle.data)).toContain(idOf('Iron Soul Core'));
    expect(Object.keys(bundle.icons.icons)).toContain('ui/rune-socket.png');
    // 1 rune icon + 3 socket textures; body.dds and the three socket arts shown still miss (Dual core has no icon).
    expect(bundle.icons.report).toMatchObject({ packed: 4, missing: 4 });
    expect(bundle.icons.report.missingRefs).toContain('Art/2DItems/SoulCores/body.dds');
    expect(bundle.descriptions.stats).toHaveProperty('additional_dexterity');
  });
});
