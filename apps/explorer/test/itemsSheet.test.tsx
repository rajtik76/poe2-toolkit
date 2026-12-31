import type { Mod } from '@poe2-toolkit/mod-extractor';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import type { Fetchers } from '../src/data/fetchers';
import { loadGemSource } from '../src/data/gemBundle';
import { gemPopupOf } from '../src/data/gemTooltip';
import { loadItemSource } from '../src/data/itemBundle';
import type { ItemSource } from '../src/data/itemBundle';
import { SAMPLE_UNIQUES } from '../src/data/sampleUniques';
import { StatBreakdown } from '../src/inspector/StatBreakdown';
import {
  artOf,
  builtBase,
  craftable,
  definitionOf,
  itemAssembly,
  fittingMods,
  fittingUniques,
  itemInput,
  itemInstanceOf,
  jewelOptions,
  knownMods,
  knownPicks,
  modOptions,
  namesakes,
  pickLimits,
  refitted,
  qualityOf,
  raritiesOf,
  statSourceName,
  socketOptions,
  topMod,
  withAugmentsPicked,
  withCorruption, markOptions, marksDesecrated, vaalRows, withUnique } from '../src/items/itemBuild';
import { itemCode, uniqueCode } from '../src/items/itemCode';
import { baseLabel, findItems, gearCategories, itemEntries, toldApart } from '../src/items/itemQuery';
import { DEFAULT_ITEM_LEVEL, NO_ITEM, readItemsPick, withItemsPick } from '../src/items/urlState';
import type { ItemsPick } from '../src/items/urlState';
import { ProblemsChip } from '../src/ui/ProblemsChip';
import { byText, change, click, flush, render, until } from './dom';
import { classesJson, rawTree } from './fixture';
import { gemFiles } from './gemFixture';
import { ID, item, itemSheetFiles, jewelSheetFiles, withNamesakes } from './itemFixture';
import { RUNE, rune, runeDescriptionsJson, runesJson } from './runeFixture';
import { tooltipsJson } from './tooltipFixture';

function fetchers(served: Record<string, unknown>): Fetchers {
  return {
    json: async (url) => {
      if (!(url in served)) {
        throw new Error(`missing ${url}`);
      }

      return served[url];
    },
    image: async () => ({}) as CanvasImageSource,
  };
}

const served = (tooltips = true): Record<string, unknown> => ({
  ...itemSheetFiles(),
  ...(tooltips && { '/d/tooltips/meta.json': { patch: '1.0.0.3.3' }, '/d/tooltips/tooltips.json': tooltipsJson() }),
});

async function open(search = '', files = served()): Promise<HTMLElement> {
  window.history.replaceState(null, '', `/?sheet=items${search}`);
  const host = render(<App base="/d" fetchers={fetchers(files)} />);
  await flush();

  return host;
}

const source = (): Promise<ItemSource> => loadItemSource('/d', fetchers(itemSheetFiles()));
const pickOf = (extra: Partial<ItemsPick>): ItemsPick => ({ ...NO_ITEM, item: ID.wand, ...extra });
const rows = (host: HTMLElement) => [...host.querySelectorAll('.item-row .name')].map((row) => row.textContent);
const chip = (host: HTMLElement, text: string) => [...host.querySelectorAll<HTMLElement>('.ui-chip')].find((item) => item.textContent === text);
const tooltipText = (host: HTMLElement) => host.querySelector('.item-tooltip .poe2-tooltip')?.textContent;

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('items sheet URL state', () => {
  it('reads an item with its rarity, mods, item level, view and quality, and nothing for a value that does not read', () => {
    expect(readItemsPick('')).toEqual(NO_ITEM);
    expect(readItemsPick('?item=FourWand1&rarity=rare&mod=IncreasedMana1:11&mod=Hybrid1:7/-6&ilvl=78&alt=1&problems=1&quality=20&kind=JewelleryQualityMana&enchant=CorruptionLife1&twice=1&notable=57190&mirrored=1&lock=1&foil=1&vaal=Own1:Vaal1&vaal=bad')).toEqual({
      item: ID.wand,
      rarity: 'rare',
      mods: [
        { id: 'IncreasedMana1', values: [11] },
        { id: 'Hybrid1', values: [7, -6] },
      ],
      itemLevel: 78,
      advanced: true,
      showProblems: true,
      quality: 20,
      qualityType: 'JewelleryQualityMana',
      enchant: 'CorruptionLife1',
      twiceCorrupted: true,
      notable: 57190,
      mirrored: true,
      hinekorasLock: true,
      foil: true,
      sockets: [],
      jewels: [],
      picks: {},
      vaal: { Own1: 'Vaal1' },
    });
    expect(readItemsPick('?item=Grand%20Spectrum&pick=jewel:emerald&pick=bad&pick=:x&pick=y:').picks).toEqual({ jewel: 'emerald' });
    expect(readItemsPick(`?item=Crest%20Shield&socket=&socket=${encodeURIComponent(RUNE.desert)}`).sockets).toEqual([null, RUNE.desert]);
    expect(readItemsPick('?item=Stocky%20Mitts&jewel=&jewel=Ruby').jewels).toEqual([null, 'Ruby']);
    expect(readItemsPick('?item=A&rarity=odd&mod=IncreasedMana1:11&ilvl=0&quality=x')).toEqual({ ...NO_ITEM, item: 'A' });
    expect(readItemsPick('?item=A&ilvl=150').itemLevel).toBe(DEFAULT_ITEM_LEVEL);
    expect(readItemsPick('?item=A&rarity=magic&mod=NoValues&mod=:4&mod=Bad:x&mod=Ok:3')).toMatchObject({ rarity: 'magic', mods: [{ id: 'Ok', values: [3] }] });
  });

  it('reads and writes the marks of a mod', () => {
    const search = '?item=A&rarity=rare&mod=X:1:fractured&mod=Y:2/3:crafted&mod=Z:4:fractured-crafted&mod=W:5:desecrated&mod=V:6&mod=U:7:odd';
    const { mods } = readItemsPick(search);

    expect(mods).toEqual([
      { id: 'X', values: [1], fractured: true },
      { id: 'Y', values: [2, 3], crafted: true },
      { id: 'Z', values: [4], fractured: true, crafted: true },
      { id: 'W', values: [5], desecrated: true },
      { id: 'V', values: [6] },
    ]);
    expect(readItemsPick(new URL(withItemsPick('https://x.dev/', pickOf({ item: 'A', rarity: 'rare', mods }))).search).mods).toEqual(mods);
  });

  it('writes the pick, each default left out, and drops it all for no item', () => {
    const pick = pickOf({ rarity: 'rare', mods: [{ id: 'Hybrid1', values: [7, 6] }], itemLevel: 78, advanced: true, quality: 20 });

    expect(withItemsPick('https://x.dev/?sheet=items&item=Old&mod=X:1', pick)).toBe(
      'https://x.dev/?sheet=items&item=FourWand1&rarity=rare&mod=Hybrid1%3A7%2F6&ilvl=78&alt=1&quality=20',
    );
    expect(withItemsPick('https://x.dev/?sheet=items', pickOf({ mods: [{ id: 'X', values: [1] }] }))).toBe('https://x.dev/?sheet=items&item=FourWand1');
    expect(withItemsPick('https://x.dev/?sheet=items&item=A&alt=1', NO_ITEM)).toBe('https://x.dev/?sheet=items');
    // The sockets in order, an empty one as nothing; empty sockets alone are left out.
    expect(withItemsPick('https://x.dev/', pickOf({ sockets: [null, RUNE.desert] }))).toBe(`https://x.dev/?item=FourWand1&socket=&socket=${encodeURIComponent(RUNE.desert)}`);
    expect(withItemsPick('https://x.dev/', pickOf({ sockets: [null] }))).toBe('https://x.dev/?item=FourWand1');
    // The jewels the same way.
    expect(withItemsPick('https://x.dev/', pickOf({ jewels: [null, 'Ruby'] }))).toBe('https://x.dev/?item=FourWand1&jewel=&jewel=Ruby');
    expect(withItemsPick('https://x.dev/', pickOf({ jewels: [null] }))).toBe('https://x.dev/?item=FourWand1');
    // A unique's options, each choice to its option.
    expect(withItemsPick('https://x.dev/', pickOf({ picks: { slot: 'gloves', defence: 'armour' } }))).toBe('https://x.dev/?item=FourWand1&pick=slot%3Agloves&pick=defence%3Aarmour');
    // Its enchantments and marks.
    expect(withItemsPick('https://x.dev/', pickOf({ enchant: 'CorruptionLife1', notable: 57190, mirrored: true, foil: true }))).toBe(
      'https://x.dev/?item=FourWand1&enchant=CorruptionLife1&notable=57190&mirrored=1&foil=1',
    );
    expect(withItemsPick('https://x.dev/', pickOf({ enchant: 'CorruptionLife1', twiceCorrupted: true }))).toBe('https://x.dev/?item=FourWand1&enchant=CorruptionLife1&twice=1');
    expect(withItemsPick('https://x.dev/', pickOf({ hinekorasLock: true, vaal: { Own1: 'Vaal1', Own2: 'Vaal2' } }))).toBe('https://x.dev/?item=FourWand1&lock=1&vaal=Own1%3AVaal1&vaal=Own2%3AVaal2');
    // No second corruption without a first.
    expect(readItemsPick('?item=A&twice=1').twiceCorrupted).toBe(false);
    expect(readItemsPick('?item=A&notable=x').notable).toBeNull();
    // The kind of a quality, with a quality only.
    expect(withItemsPick('https://x.dev/', pickOf({ quality: 20, qualityType: 'Mana' }))).toBe('https://x.dev/?item=FourWand1&quality=20&kind=Mana');
    expect(withItemsPick('https://x.dev/', pickOf({ qualityType: 'Mana' }))).toBe('https://x.dev/?item=FourWand1');
    // The row of the base's name.
  });
});

describe('item queries', () => {
  it('lists the items by name, their slots, and keeps what the filter asks', async () => {
    const entries = itemEntries(await source());
    const names = (filter: Partial<Parameters<typeof findItems>[1]>) =>
      findItems(entries, { query: '', gear: false, categories: new Set(), rarities: new Set(), ...filter }).map(({ name }) => name);

    expect(entries.map(({ name }) => name)).toEqual(['Crest Shield', 'Heavy Belt', 'Life Flask', "Meginord's Girdle", 'Neural Catalyst', 'Orb', 'Refined Neural Catalyst', 'Withered Wand']);
    expect(gearCategories(entries)).toEqual(['Belt', 'Life Flask', 'Shield', 'Wand']);
    expect(names({ gear: true })).not.toContain('Orb');
    expect(names({ categories: new Set(['Belt']) })).toEqual(['Heavy Belt', "Meginord's Girdle"]);
    expect(names({ rarities: new Set(['unique']) })).toEqual(["Meginord's Girdle"]);
    // By name or by class, the class label first, else the item class.
    expect(names({ query: 'WAND' })).toEqual(['Withered Wand']);
    expect(names({ query: 'lifeflask' })).toEqual(['Life Flask']);
    expect(names({ query: 'stackable' })).toEqual(['Neural Catalyst', 'Orb', 'Refined Neural Catalyst']);
  });
});

describe('making an item', () => {
  it("makes gear with a mod domain magic or rare where item-extractor's rarities have them (a flask magic only), and nothing else", async () => {
    const { items } = await source();

    expect(raritiesOf(items[ID.wand]!)).toEqual(['normal', 'magic', 'rare']);
    expect(raritiesOf(items['Life Flask']!)).toEqual(['normal', 'magic']);
    expect(raritiesOf({ ...items[ID.wand]!, rarities: null })).toEqual(['normal']);
    expect([items.Orb!, items["Meginord's Girdle"]!].map((item) => [craftable(item), raritiesOf(item)])).toEqual([
      [false, ['normal']],
      [false, ['normal']],
    ]);
  });

  it("makes the pick item-core's item: the base's sockets holding the augments picked, none for what takes no mods", async () => {
    const data = await source();

    // Before the augments load, the sockets are there, empty; then the augments are put in.
    expect(itemInstanceOf(data, pickOf({ item: 'Crest Shield', rarity: 'rare', quality: 30, sockets: [RUNE.desert, null] }))).toEqual({
      base: 'Crest Shield',
      rarity: 'rare',
      itemLevel: DEFAULT_ITEM_LEVEL,
      quality: 30,
      sockets: [null, null],
    });
    expect(itemInstanceOf(data, pickOf({ item: 'Crest Shield', sockets: [RUNE.desert, null] }), runesJson())?.sockets).toEqual([RUNE.desert, null]);
    // A pick that makes no item the game can have: none, and why (item-core's assembleItem).
    expect(itemAssembly(data, pickOf({ item: 'Crest Shield', quality: 50, sockets: [RUNE.desert, 'Gone', 'More'] }), runesJson())).toEqual({
      item: null,
      problems: [
        { part: 'quality', problem: 'limit' },
        { part: 'socket', index: 2, id: 'More', problem: 'limit' },
        { part: 'socket', index: 1, id: 'Gone', problem: 'unknown' },
      ],
    });
    expect(itemInstanceOf(data, pickOf({ item: 'Heavy Belt' }))?.sockets).toEqual([]);
    // A Bejewelled base: its jewel socket beside its one augment socket, both empty.
    const bejewelled = { ...data, items: { ...data.items, Twilight: { ...data.items[ID.wand]!, maxSockets: 1, socketCap: 1, jewelSockets: 1 } } };
    const twilight = itemInstanceOf(bejewelled, pickOf({ item: 'Twilight', rarity: 'rare' }), runesJson());

    expect([twilight?.sockets, twilight?.jewels]).toEqual([[null], [null]]);
    expect([itemInstanceOf(data, pickOf({ item: "Meginord's Girdle" })), itemInstanceOf(data, pickOf({ item: 'Gone' })), itemInstanceOf(data, NO_ITEM)]).toEqual([null, null, null]);
  });

  it("makes a unique the explorer defines from its definition, at the options picked, a stale one at its first", async () => {
    const data = await loadItemSource('/d', fetchers(jewelSheetFiles()));

    // The fixture has Grand Spectrum's bases and mods and Tabula Rasa's base, not Safrin's Resolve's ring.
    expect(fittingUniques(data).map(({ unique }) => unique)).toEqual(['Tabula Rasa', 'Grand Spectrum']);
    expect([definitionOf(data, 'Grand Spectrum')?.base, definitionOf(data, "Sekhema's Resolve Fire"), definitionOf(data, null)]).toEqual([ID.ruby, null, null]);
    expect(knownPicks(definitionOf(data, 'Grand Spectrum')!, { jewel: 'emerald', odd: 'x', jewel2: 'ruby' })).toEqual({ jewel: 'emerald' });
    expect(knownPicks(definitionOf(data, 'Tabula Rasa')!, { jewel: 'emerald' })).toEqual({});

    const spectrum = (picks: Record<string, string>) => itemInstanceOf(data, pickOf({ item: 'Grand Spectrum', picks }), {});

    expect(spectrum({ jewel: 'emerald' })).toEqual({
      base: ID.emerald,
      rarity: 'unique',
      unique: 'Grand Spectrum',
      sockets: [],
      picks: { jewel: 'emerald' },
      explicits: [{ id: 'UniqueMaximumSpiritPerStackableJewel1', values: [2] }],
    });
    expect(spectrum({ jewel: 'gone' })).toBeNull();
    // Its art: the variant its option picks; a base's and a unique without a definition its own.
    const items = data.items;

    expect([
      artOf(data, items['Grand Spectrum']!, spectrum({ jewel: 'emerald' })),
      artOf(data, items['Grand Spectrum']!, spectrum({})),
      artOf(data, { ...items['Grand Spectrum']!, variants: null }, spectrum({ jewel: 'emerald' })),
      artOf(data, items['Tabula Rasa']!, itemInstanceOf(data, pickOf({ item: 'Tabula Rasa' }), {})),
      artOf(data, items[ID.wand]!, null),
    ]).toEqual(['Art/GrandSpectrum_Emerald.dds', 'Art/GrandSpectrum_Ruby.dds', 'Art/GrandSpectrum_Ruby.dds', null, 'Art/Wand.dds']);
    expect(itemInstanceOf(data, pickOf({ item: 'Tabula Rasa' }), {})?.jewels).toHaveLength(6);
    // Its tooltip reads the unique's mods, not the pick's.
    expect(itemInput(data, pickOf({ item: 'Grand Spectrum', picks: { jewel: 'sapphire' }, mods: [{ id: 'IncreasedMana1', values: [11] }] }), { patch: '1.0.0.3.3', runes: {}, descriptions: runeDescriptionsJson() })).toMatchObject({
      base: ID.sapphire,
      unique: 'Grand Spectrum',
      explicits: [{ id: 'UniqueAllResistancePerStackableJewel1', values: [6] }],
    });
  });

  it('writes the call that makes a jewel for the passive tree, for a jewel alone', () => {
    const spectrum = SAMPLE_UNIQUES.find(({ unique }) => unique === 'Grand Spectrum')!;
    const pick = { ...pickOf({ rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }] }), item: ID.ruby };

    expect(itemCode(pick, '1.0.0.3.3', {}, true)).toContain(
      `const jewel = jewelInfo({ items, augments: {}, mods, descriptions }, tooltipData, { base: "${ID.ruby}", rarity: 'rare', sockets: [], explicits: [{ id: "IncreasedMana1", values: [11] }] });`,
    );
    expect(uniqueCode({ ...pick, item: 'Grand Spectrum' }, spectrum, '1.0.0.3.3', {}, true)).toContain('const jewel = jewelInfo({ ...data, descriptions }, tooltipData, made);');
    // Its quality and its corruption too, which its lines read.
    const worn = { ...pick, quality: 20, qualityType: 'CurrencyJewelQualityMana' };
    const marks = { corrupted: true, enchants: [{ id: 'CorruptionLife1', values: [5] }] };
    const written = `quality: 20, qualityType: "CurrencyJewelQualityMana", corrupted: true, enchants: [{"id":"CorruptionLife1","values":[5]}] }); // JewelInfo`;

    expect(itemCode(worn, '1.0.0.3.3', marks, true)).toContain(`jewelInfo({ items, augments: {}, mods, descriptions, qualityTypes }, tooltipData, { base: "${ID.ruby}", rarity: 'rare', sockets: [], explicits: [{ id: "IncreasedMana1", values: [11] }], ${written}`);
    expect(uniqueCode({ ...worn, item: 'Grand Spectrum' }, spectrum, '1.0.0.3.3', marks, true)).toContain(`jewelInfo({ ...data, descriptions, qualityTypes }, tooltipData, { ...made, ${written}`);
    expect(itemCode({ ...pick, quality: 20 }, '1.0.0.3.3', {}, true)).toContain('values: [11] }], quality: 20 }); // JewelInfo');
    expect([itemCode(pick, '1.0.0.3.3'), uniqueCode({ ...pick, item: 'Grand Spectrum' }, spectrum, '1.0.0.3.3')].some((code) => code.includes('jewelInfo'))).toBe(false);
  });

  it("writes the calls for a unique the explorer defines: its definition, newUnique at the picks, its sockets, its tooltip", () => {
    const splendour = SAMPLE_UNIQUES.find(({ unique }) => unique === "Atziri's Splendour")!;
    const code = uniqueCode(
      { ...pickOf({ picks: { defence: 'armour' }, sockets: ['Soul Core of Tacati', null], jewels: [null, ID.ruby], advanced: true, showProblems: true, quality: 20 }), item: "Atziri's Splendour" },
      splendour,
      '1.0.0.3.3',
    );

    expect(code).toContain('const definition: UniqueDefinition = {');
    expect(code).toContain('let made = withQuality(data, newUnique(data, "Atziri\'s Splendour", {"defence":"armour"}), 20);');
    expect(code).toContain('made = socket(data, made, 0, "Soul Core of Tacati");');
    expect(code).toContain(`made = socketJewel(data, made, 1, { base: "${ID.ruby}", rarity: 'rare', sockets: [] });`);
    expect(code).toContain('itemLevel: 82, advanced: true, showProblems: true, quality: 20 }');
    expect(uniqueCode({ ...pickOf({}), item: 'Tabula Rasa' }, SAMPLE_UNIQUES[0]!, '1.0.0.3.3')).toContain("newUnique(data, \"Tabula Rasa\"), 0);");
  });

  it("makes gloves with Cadigan's Epiphany item-core's item with a jewel socket, and offers in it the jewels that go in", async () => {
    const files = jewelSheetFiles();
    const data = await loadItemSource('/d', fetchers(files));
    const runes = files['/d/runes/runes.json'] as ReturnType<typeof runesJson>;
    const gloves = itemInstanceOf(data, pickOf({ item: ID.mitts, rarity: 'rare', sockets: [RUNE.epiphany], jewels: [null] }), runes)!;

    expect(gloves).toEqual({ base: ID.mitts, rarity: 'rare', itemLevel: DEFAULT_ITEM_LEVEL, sockets: [], socketsDestroyedBy: RUNE.epiphany, jewels: [null] });
    // A jewel of a base the data lacks: no item.
    expect(itemAssembly(data, pickOf({ item: ID.mitts, rarity: 'rare', sockets: [RUNE.epiphany], jewels: ['Iron Rune'] }), runes)?.problems).toEqual([
      { part: 'jewel', index: 0, problem: 'jewel', problems: [{ part: 'base', id: 'Iron Rune', problem: 'unknown' }] },
    ]);
    expect(itemInstanceOf(data, pickOf({ item: ID.mitts, rarity: 'rare', sockets: [RUNE.epiphany], jewels: [ID.emerald] }), runes)?.jewels).toEqual([
      { base: ID.emerald, rarity: 'rare', sockets: [] },
    ]);
    expect(jewelOptions(data, runes, gloves, 0)).toEqual([ID.ruby, ID.emerald, ID.sapphire]);
    expect(jewelOptions(data, runes, gloves, 1)).toEqual([]);
  });

  it("offers in a socket what item-core lets in, and gives buildTooltip the augments in the item's sockets", async () => {
    const data = await source();
    const runes = runesJson();
    const shield = itemInstanceOf(data, pickOf({ item: 'Crest Shield', sockets: [RUNE.desert] }))!;

    // Desert Rune goes in by its Armour slot; the others name slots of other items.
    expect(socketOptions(data, runes, shield, 0)).toEqual([RUNE.desert]);
    expect(socketOptions(data, runes, itemInstanceOf(data, pickOf({}))!, 0)).toEqual([]);
    const runeSource = { patch: '1.0.0.3.3', runes, descriptions: runeDescriptionsJson() };

    expect(itemInput(data, pickOf({ item: 'Crest Shield', sockets: [RUNE.desert] }), runeSource)).toMatchObject({
      augments: [{ id: RUNE.desert }],
      augmentData: { [RUNE.desert]: runes[RUNE.desert] },
      augmentSlots: ['Armour'],
      // The mods' descriptions and the augments', picked for what the item reads.
      descriptions: { blocks: expect.any(Array) },
    });
    expect(itemInput(data, pickOf({ item: 'Crest Shield', sockets: [RUNE.desert] }))).not.toHaveProperty('augments');
    expect(itemInput(data, pickOf({ item: 'Crest Shield' }), runeSource)).not.toHaveProperty('augments');
  });

  it("sets the quality the item takes, and gives buildTooltip none for an item that takes none", async () => {
    const data = await source();

    expect([qualityOf(data.items[ID.wand]!), qualityOf(data.items['Heavy Belt']!), qualityOf(data.items["Meginord's Girdle"]!)]).toEqual([20, 0, 0]);
    expect(itemInput(data, pickOf({ item: 'Heavy Belt', quality: 20 }))).not.toHaveProperty('quality');
    // What takes no mods keeps the quality its base takes: a unique none, a base of no gear its own.
    expect(itemInput(data, pickOf({ item: "Meginord's Girdle", quality: 20 }))).not.toHaveProperty('quality');
    const tablet = { ...data, items: { ...data.items, Tablet: { ...data.items[ID.wand]!, gearCategory: null, maxQuality: 20 } } };

    expect(itemInput(tablet, pickOf({ item: 'Tablet', quality: 20 }))?.quality).toBe(20);
    expect(itemInput(tablet, pickOf({ item: 'Tablet' }))).not.toHaveProperty('quality');
    // Kept to item-core's qualityLimit: a weapon's 30%, the Vaal Infuser's.
    expect(itemInput(data, pickOf({ quality: 30 }))?.quality).toBe(30);
    // Past it: no item the game can have, its base shown as it drops.
    expect(itemInput(data, pickOf({ quality: 50 }))).not.toHaveProperty('quality');
  });

  it('gives buildTooltip the item, the mods it names and has, their description blocks and the ladders', async () => {
    const data = await source();
    const input = itemInput(data, pickOf({ rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }], itemLevel: 78, advanced: true, quality: 20 }))!;

    expect(input).toMatchObject({ kind: 'item', base: ID.wand, rarity: 'rare', explicits: [{ id: 'IncreasedMana1', values: [11] }], itemLevel: 78, advanced: true, quality: 20 });
    expect(Object.keys(input.mods)).toEqual(['IncreasedMana1']);
    expect(Object.keys(input.descriptions!).length).toBe(2);
    expect(Object.keys((input.descriptions as { stats: object }).stats)).toContain('base_maximum_mana');
    expect(Object.keys((input.descriptions as { stats: object }).stats)).not.toContain('cast_speed_+%');
    expect(input.modLadders).toBe(data.ladders);
    // A mod the data lacks, or a normal item given mods: no item the game can have, its base shown; a name the data lacks has no input.
    expect(itemInput(data, pickOf({ rarity: 'rare', mods: [{ id: 'Gone', values: [1] }] }))).not.toHaveProperty('explicits');
    expect(itemInput(data, pickOf({ mods: [{ id: 'IncreasedMana1', values: [11] }] }))).not.toHaveProperty('explicits');
    expect(itemInput(data, pickOf({ item: 'Nope' }))).toBeNull();
    expect(itemInput(data, NO_ITEM)).toBeNull();
    expect(knownMods(data, [{ id: 'Hybrid1', values: [1] }, { id: 'constructor', values: [] }])).toEqual([]);
    // An implicit the mods lack is left out of them: the tooltip says which.
    const odd = { ...data, items: { ...data.items, Odd: { ...data.items['Heavy Belt']!, implicits: ['Gone'] } } };

    expect(itemInput(odd, pickOf({ item: 'Odd' }))!.mods).toEqual({});
  });

  it('offers the prefixes or suffixes that can still go on, tier first, none on a normal item', async () => {
    const data = await source();
    const wand = data.items[ID.wand]!;

    expect(modOptions(data, wand, pickOf({ rarity: 'rare' }), 'Prefix').map(({ id, label }) => [id, label])).toEqual([
      ['IncreasedMana2', 'T1 · +(15-24) to maximum Mana'],
      ['IncreasedMana1', 'T2 · +(10-14) to maximum Mana'],
      ['Rarity1', 'T1 · (6-10)% increased Rarity of Items found'],
      ['Hybrid1', 'T1 · (5-9)% increased Spell Damage / +(5-8) to maximum Mana'],
    ]);
    // The item level keeps a higher mod out, the family a sibling, the slots of a magic item the rest.
    expect(modOptions(data, wand, pickOf({ rarity: 'rare', itemLevel: 5 }), 'Prefix').map(({ id }) => id)).toEqual(['IncreasedMana1', 'Rarity1']);
    expect(modOptions(data, wand, pickOf({ rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }] }), 'Prefix').map(({ id }) => id)).toEqual(['Rarity1']);
    expect(modOptions(data, wand, pickOf({ rarity: 'magic', mods: [{ id: 'CastSpeed1', values: [9] }] }), 'Suffix')).toEqual([]);
    expect(modOptions(data, wand, pickOf({}), 'Prefix')).toEqual([]);
  });

  it("offers a mod only an essence puts on the item, named after its lines, and makes an item of it", async () => {
    const data = await source();
    const wand = data.items[ID.wand]!;
    const zero = { ...data.mods.CastSpeed1!, group: null, families: ['Essence'], spawnWeights: [{ tag: 'default', weight: 0 }] };
    const essences = { ...data, mods: { ...data.mods, EssenceWand: { ...zero, essenceItemClasses: ['Ring', 'Wand'] }, EssenceRing: { ...zero, families: ['Other'], essenceItemClasses: ['Ring'] } } };
    const options = modOptions(essences, wand, pickOf({ rarity: 'rare' }), 'Suffix');

    expect(options.find(({ id }) => id === 'EssenceWand')?.label).toBe('(9-12)% increased Cast Speed · essence');
    expect(options.map(({ id }) => id)).not.toContain('EssenceRing');
    expect(itemAssembly(essences, pickOf({ rarity: 'rare', mods: [{ id: 'EssenceWand', values: [10] }] }), null)!.problems).toEqual([]);
  });

  it('offers an affix of the Genesis Tree on the class it names, marked so', async () => {
    const data = await source();
    const grown = { ...data.mods.CastSpeed1!, group: null, families: ['Grown'], spawnWeights: [{ tag: 'default', weight: 0 }, { tag: 'ring', weight: 0 }] };
    const items: ItemSource['items'] = { ...data.items, Band: { ...data.items[ID.wand]!, itemClass: 'Ring' } };
    const tree = { ...data, items, mods: { ...data.mods, GenesisTreeRingGrownCrafted: grown } };
    const labels = (base: string) => modOptions(tree, tree.items[base]!, pickOf({ item: base, rarity: 'rare' }), 'Suffix').map(({ label }) => label);

    expect(labels('Band')).toContain('(9-12)% increased Cast Speed · genesis tree');
    expect(labels(ID.wand)).not.toContain('(9-12)% increased Cast Speed · genesis tree');
  });

  it('offers the marks of a mod that leave an item the game can have', async () => {
    const data = await source();
    // Rolls from level 60: on a wand of item level 5 only fractured.
    const high = { ...data, mods: { ...data.mods, IncreasedMana1: { ...data.mods.IncreasedMana1!, level: 60, spawnLevel: 60 } } };
    const mana = { id: 'IncreasedMana1', values: [11] };

    expect(markOptions(high, pickOf({ rarity: 'rare', itemLevel: 5, mods: [{ ...mana, fractured: true }] }), 0)).toEqual(['fractured', 'fractured-crafted']);
    // A mod a link puts on an item that takes none has its own mark alone.
    expect(markOptions(data, pickOf({ item: "Meginord's Girdle", rarity: 'rare', mods: [mana] }), 0)).toEqual([null]);
    // The sheet shows such a link too: the item it is, and its mod to take off.
    expect((await open("&item=Meginord's%20Girdle&rarity=rare&mod=IncreasedMana1:11")).querySelector('[aria-label="Remove IncreasedMana1"]')).not.toBeNull();
    expect(marksDesecrated(pickOf({ mods: [mana] }))).toBe(false);
    expect(marksDesecrated(pickOf({ mods: [{ ...mana, desecrated: true }] }))).toBe(true);
  });

  it("offers as many prefixes and suffixes as the base's implicits allow: a Dusk Amulet's one prefix more", async () => {
    const data = await source();
    const dusk = {
      ...data,
      items: { ...data.items, Dusk: { ...data.items[ID.wand]!, implicits: ['DuskImplicit'] } },
      mods: {
        ...data.mods,
        DuskImplicit: {
          ...data.mods.CastSpeed1!,
          generationType: 'Unique',
          rolls: [
            { stat: 'local_maximum_prefixes_allowed_+', min: 1, max: 1, displayMin: 1, displayMax: 1 },
            { stat: 'local_maximum_suffixes_allowed_+', min: -1, max: -1, displayMin: -1, displayMax: -1 },
          ],
        },
      },
    };
    const magic = pickOf({ item: 'Dusk', rarity: 'magic' });

    expect(pickLimits(dusk, magic)).toEqual({ prefixes: 2, suffixes: 0 });
    expect(pickLimits(dusk, pickOf({ item: 'Dusk', rarity: 'normal' }))).toEqual({ prefixes: 0, suffixes: 0 });
    // An explicit picked that allows one more counts too.
    expect(pickLimits(dusk, pickOf({ rarity: 'rare', mods: [{ id: 'DuskImplicit', values: [1, -1] }] }))).toEqual({ prefixes: 4, suffixes: 2 });
    // A rare jewel's own, and a corrupted one's.
    const jewel = { ...data, items: { ...data.items, [ID.ruby]: { ...data.items[ID.wand]!, itemClass: 'Jewel' } } };

    expect(pickLimits(jewel, pickOf({ item: ID.ruby, rarity: 'rare' }))).toEqual({ prefixes: 2, suffixes: 2 });
    expect(pickLimits(jewel, pickOf({ item: ID.ruby, rarity: 'rare', enchant: 'CorruptionLife1' }))).toEqual({ prefixes: 3, suffixes: 3, total: 5 });
    // So does an augment in the item made, once the augments load.
    const allowing = { Serle: { ...runesJson()[RUNE.desert]!, slotClasses: { All: [] }, slotFlags: { All: null }, effectStats: [{ slot: 'All', stats: [{ stat: 'local_maximum_suffixes_allowed_+', value: 1 }] }] } };
    const socketed = { base: ID.wand, rarity: 'rare' as const, sockets: ['Serle'] };

    expect(pickLimits(dusk, pickOf({ rarity: 'rare' }), allowing, socketed)).toEqual({ prefixes: 3, suffixes: 4 });
    // A magic Dusk with a prefix takes a second, and no suffix.
    const picked = pickOf({ item: 'Dusk', rarity: 'magic', mods: [{ id: 'Hybrid1', values: [7, 6] }] });

    expect(modOptions(dusk, dusk.items.Dusk!, picked, 'Prefix').length).toBeGreaterThan(0);
    expect(modOptions(dusk, dusk.items.Dusk!, picked, 'Suffix')).toEqual([]);
  });

  it("offers a desecrated mod its tags let on, and a mod of the tag a warping rune in its sockets gives the item", async () => {
    const data = await source();
    const wand = data.items[ID.wand]!;
    const cast = data.mods.CastSpeed1!;
    const mods = {
      ...data.mods,
      Desecrated: { ...cast, domain: 'Unveiled', domainId: 28, group: null, families: ['Desecrated'] },
      Blood: { ...cast, domain: 'Sentinel', domainId: 30, group: null, families: ['Blood'] },
      Destruction: { ...cast, group: null, families: ['Destruction'], spawnWeights: [{ tag: 'destruction', weight: 1 }, { tag: 'default', weight: 0 }] },
    };
    const warped = { ...data, mods };
    const desert = runesJson()[RUNE.desert]!;
    const runes = { Warping: { ...desert, slotClasses: { Weapon: ['Wand'] }, slotFlags: { Weapon: null }, itemTags: [{ slot: 'Weapon', tags: ['destruction'] }] } };
    const made = { base: ID.wand, rarity: 'rare' as const, sockets: ['Warping'] };
    const ids = (pick: ItemsPick, augments: typeof runes | null, instance: typeof made | null = null) =>
      modOptions(warped, wand, pick, 'Suffix', augments, instance).map(({ id, label }) => [id, label]);

    expect(ids(pickOf({ rarity: 'rare' }), null)).toContainEqual(['Desecrated', '(9-12)% increased Cast Speed · desecrated']);
    // What a Bloodmark becomes, which goes on fractured.
    expect(ids(pickOf({ rarity: 'rare' }), null)).toContainEqual(['Blood', '(9-12)% increased Cast Speed · bloodforged']);
    expect(topMod('Blood', mods.Blood)).toEqual({ id: 'Blood', values: [12], fractured: true });
    // A bone desecrates a rare item only.
    expect(ids(pickOf({ rarity: 'magic' }), null).map(([id]) => id)).not.toContain('Desecrated');
    expect(ids(pickOf({ rarity: 'rare', sockets: ['Warping'] }), null, made).map(([id]) => id)).not.toContain('Destruction');
    expect(ids(pickOf({ rarity: 'rare', sockets: ['Warping'] }), runes, made).map(([id]) => id)).toContain('Destruction');
    // The rune picked but not in the item made gives no tag.
    expect(ids(pickOf({ rarity: 'rare', sockets: ['Warping'] }), runes).map(([id]) => id)).not.toContain('Destruction');
    // The mod of its tag goes with the rune.
    const picked = [{ id: 'Destruction', values: [10] }];

    expect(fittingMods(warped, pickOf({ rarity: 'rare', mods: picked, sockets: ['Warping'] }), runes)).toEqual(picked);
    expect(fittingMods(warped, pickOf({ rarity: 'rare', mods: picked, sockets: [null] }), runes)).toEqual([]);
  });

  it('labels a mod without a ladder by its lines alone', async () => {
    const data = await source();
    const loose = { ...data, ladders: {}, mods: { ...data.mods, Loose: { ...data.mods.CastSpeed1!, group: null, families: ['Loose'] } } };

    expect(modOptions(loose, data.items[ID.wand]!, pickOf({ rarity: 'magic' }), 'Suffix').map(({ id, label }) => [id, label])).toEqual([
      ['Loose', '(9-12)% increased Cast Speed'],
      ['CastSpeed1', '(9-12)% increased Cast Speed'],
    ]);
  });

  it('starts a picked mod at the top of its range', async () => {
    const data = await source();

    expect(topMod('Hybrid1', data.mods.Hybrid1!)).toEqual({ id: 'Hybrid1', values: [9, 8] });
  });

  it('keeps the mods that still go on the item at its rarity and item level, each in turn', async () => {
    const data = await source();
    const mods = [
      { id: 'IncreasedMana2', values: [20] },
      { id: 'Rarity1', values: [8] },
      { id: 'CastSpeed1', values: [10] },
    ];

    expect(fittingMods(data, pickOf({ rarity: 'rare', mods }))).toEqual(mods);
    // Magic: its first prefix and its first suffix.
    expect(fittingMods(data, pickOf({ rarity: 'magic', mods })).map(({ id }) => id)).toEqual(['IncreasedMana2', 'CastSpeed1']);
    // A lower item level drops a mod above it; normal keeps none.
    expect(fittingMods(data, pickOf({ rarity: 'rare', mods, itemLevel: 5 })).map(({ id }) => id)).toEqual(['Rarity1', 'CastSpeed1']);
    expect(fittingMods(data, pickOf({ mods }))).toEqual([]);
    // A problem of the item that is no mod's (an item level past the game's): no mod taken out for it.
    expect(fittingMods(data, pickOf({ rarity: 'rare', mods, itemLevel: 150 }))).toEqual(mods);
  });

  it('writes the calls for the pick: the extractors, the options with their tiers, and the tooltip', () => {
    const rare = itemCode({ ...pickOf({ rarity: 'rare', mods: [{ id: 'Hybrid1', values: [7, 6] }], advanced: true, quality: 20 }), item: ID.wand }, '1.0.0.3.3');

    expect(rare).toContain("const limits = affixLimits({ items, mods }, { base: \"FourWand1\", rarity: 'rare', sockets: [] }, 'rare');");
    expect(rare).toContain("addableMods({ ...item, base: \"FourWand1\" }, mods, [\"Hybrid1\"], { rarity: 'rare', itemLevel: 82, limits, sources: [...essenceSources(mods), ...genesisTreeSources(mods), ...liquidEmotionSources(mods), ...stonefistSources(mods)], bones })");
    expect(rare).toContain("rarity: 'rare', explicits: [{ id: \"Hybrid1\", values: [7, 6] }], advanced: true, quality: 20 }");
    expect(itemCode({ ...pickOf({}), item: ID.wand }, '1.0.0.3.3')).toContain(`modLadders: ladders, bones, itemLevel: ${DEFAULT_ITEM_LEVEL} },`);
    // Put together with what the sheet puts it together with: a mod only an essence or a bone puts on goes on here too.
    expect(itemCode({ ...pickOf({ rarity: 'rare', sockets: [RUNE.iron] }), item: ID.wand }, '1.0.0.3.3')).toContain(
      'assembleItem({ items, augments: runes, mods, modSources: [...essenceSources(mods), ...genesisTreeSources(mods), ...liquidEmotionSources(mods), ...stonefistSources(mods)], bones }, {',
    );
    // Cadigan's Epiphany, then a jewel in the socket it made.
    const gloves = itemCode({ ...pickOf({ rarity: 'rare', sockets: [RUNE.epiphany], jewels: [null, ID.ruby] }), item: ID.mitts }, '1.0.0.3.3');

    expect(gloves).toContain("import { affixLimits, assembleItem, itemStats, socketedAugments, statTotals } from '@poe2-toolkit/item-core';");
    expect(gloves).toContain(`sockets: ["${RUNE.epiphany}"], jewels: [null, { base: "${ID.ruby}", rarity: 'rare' }] });`);
    expect(itemCode({ ...pickOf({ sockets: [RUNE.desert] }), item: 'Crest Shield' }, '1.0.0.3.3')).not.toContain('jewels:');
  });

  it('refuses bones that are not a list', async () => {
    await expect(loadItemSource('/d', fetchers({ ...itemSheetFiles(), '/d/mods/bones.json': {} }))).rejects.toThrow('bones.json is not a list');
  });

  it('refuses mod ladders that are not an object', async () => {
    await expect(loadItemSource('/d', fetchers({ ...itemSheetFiles(), '/d/mods/mod-ladders.json': [] }))).rejects.toThrow('mod-ladders.json is not an object');
  });
});

describe('the tooltip of the gem an item links', () => {
  it("builds the gem's tooltip at the item's level or over its levels, and none without the gems, for a key they lack, or when it does not build", async () => {
    const gems = await loadGemSource('/d/gems', fetchers(gemFiles()));
    const popup = gemPopupOf(gems, tooltipsJson(), '/d/gems', '/d/tooltips');

    expect(popup({ key: 'Metadata/Items/Gems/SkillGemIceNova', level: 1 })?.tooltip.title.map((span) => span.text).join('')).toBe('Ice Nova');
    expect(popup({ key: 'Metadata/Items/Gems/SkillGemIceNova' })?.artUrl('Art/Other')).toBe('/d/tooltips/icons/Art/Other.png');
    expect(popup({ key: 'Nope' })).toBeNull();
    expect(gemPopupOf(null, tooltipsJson(), '/d/gems', '/d/tooltips')({ key: 'Metadata/Items/Gems/SkillGemIceNova' })).toBeNull();
    // Tooltip data without a gem's art: no popup rather than an error.
    expect(gemPopupOf(gems, { ...tooltipsJson(), art: {} } as never, '/d/gems', '/d/tooltips')({ key: 'Metadata/Items/Gems/SkillGemIceNova' })).toBeNull();
  });
});

describe('Items sheet', () => {
  it('loads the items, marks the sheet, and lists the gear by icon and in the list', async () => {
    window.history.replaceState(null, '', '/?sheet=items');
    const host = render(<App base="/d" fetchers={fetchers(served())} />);

    expect(host.textContent).toContain('Loading the items');
    await flush();
    expect(host.querySelector('.sheet-tab[aria-current=page]')?.textContent).toBe('05 Items');
    expect(host.querySelector('.top-bar h1')?.textContent).toBe('Item database');
    expect(host.querySelector('.top-bar .stats')?.textContent).toContain('8 items · 5 gear');
    // Gear only at first: no currency.
    expect(rows(host)).toEqual(['Crest Shield', 'Heavy Belt', 'Life Flask', "Meginord's Girdle", 'Withered Wand']);
    expect(host.querySelectorAll('.item-grid li')).toHaveLength(5);
    // An item without an icon has an empty square.
    expect(host.querySelector('[aria-label="Heavy Belt"] span.item-icon')).not.toBeNull();
    expect(host.querySelector('[aria-label="Withered Wand"] img')?.getAttribute('src')).toBe('/d/items/icons/Art/Wand.png');
    expect(host.querySelector('.detail h2')?.textContent).toBe('No item picked');
    // The tour of the sheet's tabs.
    expect(host.querySelector('.detail')?.textContent).toContain("item-extractor's README");
  });

  it('filters by gear, slot, rarity and search', async () => {
    const host = await open();
    vi.useFakeTimers();

    click(chip(host, 'gear only'));
    expect(rows(host)).toContain('Orb');
    click(chip(host, 'Belt'));
    expect(rows(host)).toEqual(['Heavy Belt', "Meginord's Girdle"]);
    click(chip(host, 'unique'));
    expect(rows(host)).toEqual(["Meginord's Girdle"]);
    click(chip(host, 'unique'));
    click(chip(host, 'Belt'));
    change(host.querySelector('input[type=search]'), 'wand');
    act(() => vi.runOnlyPendingTimers());
    expect(rows(host)).toEqual(['Withered Wand']);
  });

  it('opens an item from the grid or the list, and back to the grid', async () => {
    const host = await open();

    click(host.querySelector('[aria-label="Heavy Belt"]'));
    expect(window.location.search).toBe('?sheet=items&item=Heavy+Belt');
    expect(host.querySelector('.item-tooltip .poe2-tooltip__title')?.textContent).toBe('Heavy Belt');
    expect(host.querySelector('.detail h2')?.textContent).toBe('Heavy Belt');
    expect(host.querySelector('.item-view .item-art')).toBeNull();
    click(byText(host, '.item-row .name', 'Withered Wand')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1');
    // Its art beside its tooltip, and in the panel, from the items' icons; the belt has none.
    expect(host.querySelector('.item-view .item-art')?.getAttribute('src')).toBe('/d/items/icons/Art/Wand.png');
    expect([...host.querySelectorAll('.detail .art-strip img')].map((img) => img.getAttribute('src'))).toEqual(['/d/items/icons/Art/Wand.png']);
    click(byText(host, '.node-row .name', 'All items')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items');
    expect(host.querySelector('.item-grid')).not.toBeNull();
    // The cross by its name goes back to every listed item too.
    click(host.querySelector('[aria-label="Heavy Belt"]'));
    expect(host.querySelector('.item-head h2')?.textContent).toBe('Heavy Belt');
    click(host.querySelector('[aria-label="Close the item, back to all items"]'));
    expect(window.location.search).toBe('?sheet=items');
    expect(host.querySelector('.item-grid')).not.toBeNull();
  });

  it('makes a base rare: a mod picked, its value set, rolled, taken off, cleared; normal again drops them', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const host = await open('&item=FourWand1');
    const select = (label: string) => [...host.querySelectorAll<HTMLSelectElement>('.item-crafter select')].find((item) => item.closest('.ui-field')?.textContent?.startsWith(label))!;

    click(byText(host, '.item-crafter [role=radio]', 'Rare'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare');
    expect([...select('Add a prefix').options].map((option) => option.textContent)).toEqual([
      'Pick a prefix',
      'T1 · +(15-24) to maximum Mana',
      'T2 · +(10-14) to maximum Mana',
      'T1 · (6-10)% increased Rarity of Items found',
      'T1 · (5-9)% increased Spell Damage / +(5-8) to maximum Mana',
    ]);
    change(select('Add a prefix'), 'IncreasedMana1');
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A14');
    expect(tooltipText(host)).toContain('+14 to maximum Mana');
    // The picked option goes back to the prompt; the value is kept to its range, and a number that does not read keeps it.
    change(select('Add a prefix'), '');
    const value = () => host.querySelector<HTMLInputElement>('.item-mod-list input')!;

    change(value(), '99');
    expect(value().value).toBe('14');
    change(value(), '11');
    expect(tooltipText(host)).toContain('+11 to maximum Mana');
    change(value(), 'x');
    expect(value().value).toBe('11');

    click(chip(host, 'roll the rest'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A11&mod=CastSpeed1%3A9&mod=Rarity1%3A6');
    // One mod's value changes, the others' stay.
    change(host.querySelectorAll<HTMLInputElement>('.item-mod-list input')[1]!, '10');
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A11&mod=CastSpeed1%3A10&mod=Rarity1%3A6');
    expect(select('Add a suffix').options[0]!.textContent).toBe('None left');
    // Full: the button rolls the item again, every mod anew.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    click(chip(host, 're-roll'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=Rarity1%3A10&mod=CastSpeed1%3A12&mod=Hybrid1%3A9%2F8');
    vi.spyOn(Math, 'random').mockReturnValue(0);
    click(chip(host, 're-roll'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A10&mod=CastSpeed1%3A9&mod=Rarity1%3A6');
    change(host.querySelectorAll<HTMLInputElement>('.item-mod-list input')[0]!, '11');
    // A mod's mark, by item-core's rules: a second crafted one is not offered.
    const markSelect = (id: string) => host.querySelector<HTMLSelectElement>(`select[aria-label="Mark of ${id}"]`)!;
    const marks = (id: string) => [...markSelect(id).options].map((option) => option.textContent);

    expect(marks('CastSpeed1')).toEqual(['no mark', 'fractured', 'crafted', 'fractured, crafted', 'desecrated']);
    change(markSelect('CastSpeed1'), 'crafted');
    expect(window.location.search).toContain('mod=CastSpeed1%3A9%3Acrafted');
    expect(marks('Rarity1')).toEqual(['no mark', 'fractured', 'desecrated']);
    change(markSelect('CastSpeed1'), '');
    expect(window.location.search).toContain('mod=CastSpeed1%3A9&');
    click(host.querySelector('[aria-label="Remove CastSpeed1"]'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A11&mod=Rarity1%3A6');
    click(chip(host, 'clear'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare');
    change(select('Add a suffix'), 'CastSpeed1');
    click(byText(host, '.item-crafter [role=radio]', 'Normal'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1');
  });

  it("offers a ring's Catalysts once it has quality, and names the kind on its tooltip and in the code", async () => {
    const files = served();
    const ring = item({ itemClass: 'Ring', gearCategory: 'Ring', classFlags: ['JEWELLERY'], maxSockets: 0, inventoryType: 'Ring', width: 1, height: 1 });
    const host = await open('&item=Gold%20Ring', { ...files, '/d/items/items.json': { ...(files['/d/items/items.json'] as object), 'Gold Ring': ring } });
    const kinds = () => [...host.querySelectorAll('.ui-field')].find((field) => field.textContent?.startsWith('Catalyst'))?.querySelector('select') ?? undefined;

    expect(kinds()).toBeUndefined();
    click(chip(host, '20% quality'));
    expect([...kinds()!.options].map((option) => option.textContent)).toEqual(['none', 'Quality (Mana Modifiers) · Neural Catalyst']);
    change(kinds()!, 'JewelleryQualityMana');
    await flush();
    expect(window.location.search).toContain('quality=20&kind=JewelleryQualityMana');
    expect(host.textContent).toContain('Quality (Mana Modifiers): +20%');
    change(kinds()!, '');
    expect(window.location.search).not.toContain('kind=');
  });

  describe('enchantments and marks', () => {
    /** An amulet, a corruption's mod for it, one of a wand's, and the tree with a notable of a recipe. */
    const files = (): Record<string, unknown> => {
      const all = served();
      const descriptions = structuredClone(all['/d/mods/stat-descriptions.json']) as { blocks: object[]; stats: Record<string, number> };
      const tree = rawTree();

      descriptions.stats['mod_granted_passive_hash'] = descriptions.blocks.push({ stats: ['mod_granted_passive_hash'], lines: ['# "Allocates {0}" passive_hash 1'], order: 90 }) - 1;
      tree.nodes['200']!.recipe = ['Ire'];
      tree.nodes['400']!.recipe = ['Fear'];

      const wand = (all['/d/mods/mods.json'] as Record<string, Mod>)['IncreasedMana1']!;
      const corruption = { ...wand, name: null, generationType: 'Corrupted', spawnWeights: [{ tag: 'amulet', weight: 1 }] };

      return {
        ...all,
        '/d/items/items.json': {
          ...(all['/d/items/items.json'] as object),
          'Gold Amulet': item({ itemClass: 'Amulet', gearCategory: 'Amulet', classFlags: ['JEWELLERY'], tags: ['amulet', 'default'], maxSockets: 0, inventoryType: 'Amulet', width: 1, height: 1 }),
        },
        '/d/mods/mods.json': {
          ...(all['/d/mods/mods.json'] as object),
          CorruptionMana1: corruption,
          CorruptionWand1: { ...corruption, spawnWeights: wand.spawnWeights },
          GrantedPassive: { ...corruption, generationType: 'Unique', stats: [], statsMarkup: [], rolls: [{ stat: 'mod_granted_passive_hash', min: 0, max: 0, displayMin: null, displayMax: null }] },
        },
        '/d/mods/stat-descriptions.json': descriptions,
        '/d/tree/meta.json': { patch: '1.0.0.3.3' },
        '/d/tree/data.json': tree,
        '/d/tree/classes.json': classesJson(),
      };
    };
    const field = (host: HTMLElement, label: string) => [...host.querySelectorAll('.ui-field')].find((each) => each.textContent?.startsWith(label))?.querySelector('select') ?? null;

    it("corrupts an item by a mod of its base's, copies it, and shows both on its tooltip and in the code", async () => {
      const host = await open('&item=Gold%20Amulet', files());
      const corruption = () => field(host, 'Corruption')!;

      expect([...corruption().options].map((option) => option.value)).toEqual(['', 'CorruptionMana1']);
      change(corruption(), 'CorruptionMana1');
      click(chip(host, 'mirrored'));
      await flush();
      expect(window.location.search).toContain('enchant=CorruptionMana1&mirrored=1');
      expect(host.querySelector('.item-tooltip')?.textContent).toMatch(/to maximum Mana.*Corrupted.*Mirrored/s);
      click(byText(host, '[role=tab]', 'Code'));
      await flush();
      expect(host.querySelector('.detail pre')?.textContent).toMatch(/corrupted: true, mirrored: true, enchants: \[\{"id":"CorruptionMana1","values":\[\d+\]\}\]/);
      expect(host.querySelector('.item-tooltip')?.textContent).not.toContain('Twice');

      const twice = () => chip(host, 'twice corrupted');

      click(twice());
      await flush();
      expect(window.location.search).toContain('enchant=CorruptionMana1&twice=1');
      expect(host.querySelector('.item-tooltip')?.textContent).toMatch(/to maximum Mana.*Twice Corrupted.*Mirrored/s);
      expect(host.querySelector('.detail pre')?.textContent).toContain('corrupted: true, twiceCorrupted: true, mirrored: true');
      change(corruption(), '');
      expect(window.location.search).not.toMatch(/enchant|twice/);
      expect(byText(host, 'button', 'twice corrupted')).toBeUndefined();
    });

    it('instils an amulet with a notable of the tree, once it loads, and no other item', async () => {
      const host = await open('&item=Gold%20Amulet', files());
      const notable = () => field(host, 'Instilled notable')!;

      await until(() => field(host, 'Instilled notable') !== null);
      expect([...notable().options].map((option) => option.textContent)).toEqual(['none', 'Iron Will', 'Swift Hunter']);
      change(notable(), '200');
      await flush();
      expect(host.querySelector('.item-tooltip')?.textContent).toContain('Allocates Swift Hunter');
      click(byText(host, '[role=tab]', 'Code'));
      await flush();
      expect(host.querySelector('.detail pre')?.textContent).toContain('passives: { 200: { name: "Swift Hunter" } }');
      change(notable(), '');
      expect(window.location.search).not.toContain('notable');
      expect(field(await open('&item=FourWand1', files()), 'Instilled notable')).toBeNull();
    });

    it('leaves the notable out until the tree names it, and names a corruption the data lacks as a problem', async () => {
      const data = await loadItemSource('/d', fetchers(files()));
      const pick = pickOf({ item: 'Gold Amulet', notable: 200 });

      expect(itemInput(data, pick)?.enchants).toEqual([]);
      expect(itemInput(data, pick, null, null, { 200: { skill: 200, name: 'Swift Hunter' } })).toMatchObject({ enchants: [{ id: 'GrantedPassive', values: [200] }], passives: { 200: { name: 'Swift Hunter' } } });
      expect(itemAssembly(data, pickOf({ item: 'Gold Amulet', enchant: 'Gone' }))?.problems).toEqual([{ part: 'enchant', index: 0, id: 'Gone', problem: 'unknown' }]);
    });

    it('keeps the augments in an item then corrupted, one that goes in no corrupted item too', async () => {
      const data = await loadItemSource('/d', fetchers(files()));
      const runes = runesJson();
      const shield = pickOf({ item: 'Crest Shield', rarity: 'rare', sockets: [RUNE.desert] });
      const strict = { ...runes, [RUNE.desert]: { ...runes[RUNE.desert]!, canSocketInCorruptedSanctified: false } };

      expect(withCorruption(data, shield, 'CorruptionWand1', strict)).toEqual({ ...shield, enchant: 'CorruptionWand1' });
      expect(itemAssembly(data, { ...shield, enchant: 'CorruptionWand1' }, strict)?.problems.filter(({ part }) => part === 'socket')).toEqual([]);
    });

    it('offers the augment a corrupted item holds, and takes a socket it has only corrupted when it no longer is', async () => {
      const all = files();
      const runes = { ...runesJson(), [RUNE.desert]: { ...runesJson()[RUNE.desert]!, canSocketInCorruptedSanctified: false } };
      const items = all['/d/items/items.json'] as ItemSource['items'];
      const shield = { ...items['Crest Shield']!, maxSockets: 1, socketCap: 3, width: 2, height: 3 };
      const data = await loadItemSource('/d', fetchers({ ...all, '/d/items/items.json': { ...items, 'Crest Shield': shield } }));
      const pick = pickOf({ item: 'Crest Shield', rarity: 'rare', enchant: 'CorruptionWand1', sockets: [RUNE.desert, null] });
      const held = { base: 'Crest Shield', rarity: 'rare' as const, corrupted: true, sockets: [RUNE.desert, null] };

      expect([socketOptions(data, runes, held, 0), socketOptions(data, runes, held, 1)]).toEqual([[RUNE.desert], []]);
      expect(withCorruption(data, pick, 'CorruptionMana1', runes).sockets).toEqual([RUNE.desert, null]);
      expect(withCorruption(data, pick, null, runes).sockets).toEqual([RUNE.desert]);
      // A name it makes no item of: nothing to count its sockets by.
      expect(withCorruption(data, pickOf({ item: "Meginord's Girdle", sockets: [RUNE.desert] }), null, runes).sockets).toEqual([RUNE.desert]);
    });

    it('opens a link to an item an augment lets be instilled, and takes the notable off with the augment', async () => {
      const all = files();
      const runes = runesJson();
      const shard = { ...runes[RUNE.desert]!, effectStats: [{ slot: 'Armour', stats: [{ stat: 'local_item_can_be_instilled', value: 1 }] }] };
      const link = { ...all, '/d/runes/runes.json': { ...runes, [RUNE.desert]: shard }, '/d/runes/stat-descriptions.json': all['/d/mods/stat-descriptions.json'] };
      const host = await open(`&item=Crest%20Shield&rarity=rare&socket=${encodeURIComponent(RUNE.desert)}&notable=200`, link);

      await until(() => host.querySelector('.item-tooltip')?.textContent?.includes('Allocates Swift Hunter') === true);

      const data = await loadItemSource('/d', fetchers(files()));
      const pick = pickOf({ item: 'Crest Shield', rarity: 'rare', sockets: [RUNE.desert], notable: 200 });

      expect(withAugmentsPicked(data, pick, [null], { [RUNE.desert]: shard })).toEqual({ ...pick, sockets: [null], notable: null });
      expect(withAugmentsPicked(data, { ...pick, sockets: [null] }, [RUNE.desert], { [RUNE.desert]: shard })).toEqual(pick);
      // Another row of its base empties its sockets; a corruption leaves it as it is.
      expect(refitted(data, { ...pick, sockets: [] }, { [RUNE.desert]: shard }).notable).toBeNull();
      expect(withCorruption(data, pick, null, { [RUNE.desert]: shard })).toEqual(pick);
      // Until the augments load, nothing says that none lets it on.
      expect(refitted(data, pick, null).notable).toBe(200);
    });

    it('writes the corruption into the code of an item with augments', () => {
      const marks = { corrupted: true, enchants: [{ id: 'CorruptionMana1', values: [11] }] };
      const enchants = 'enchants: [{"id":"CorruptionMana1","values":[11]}]';
      const base = { ...pickOf({ rarity: 'rare', sockets: [RUNE.iron, null] }), item: ID.wand };
      const unique = { ...pickOf({ sockets: ['Soul Core of Tacati'] }), item: "Atziri's Splendour" };
      const splendour = SAMPLE_UNIQUES.find((each) => each.unique === unique.item)!;

      expect(itemCode(base, '1.0.0.3.3', marks)).toContain(`corrupted: true, ${enchants}, sockets: ["${RUNE.iron}",null] }`);
      expect(itemCode(base, '1.0.0.3.3', { ...marks, twiceCorrupted: true })).toContain(`corrupted: true, twiceCorrupted: true, ${enchants}, sockets:`);
      expect(uniqueCode(unique, splendour, '1.0.0.3.3', marks)).toContain(`made = withSockets({ ...made, corrupted: true, ${enchants} }, 1);\nmade = withAugments(data, made, ["Soul Core of Tacati"]);`);
      expect(uniqueCode(unique, splendour, '1.0.0.3.3', { corrupted: true })).toContain('enchants: [] }, 1);');
    });

    it("puts an item under Hinekora's Lock, on its tooltip and in the code", async () => {
      const host = await open('&item=Gold%20Amulet', files());

      click(chip(host, "Hinekora's Lock"));
      await flush();
      expect(window.location.search).toContain('lock=1');
      expect(host.querySelector('.item-tooltip')?.textContent).toMatch(/The Lock foresees\.$/);
      click(byText(host, '[role=tab]', 'Code'));
      await flush();
      expect(host.querySelector('.detail pre')?.textContent).toContain('hinekorasLock: true');
    });

    describe('a unique a Vaal Cultivation Orb changes', () => {
      const OWN = ['UniqueIncreasedEnergyShield2', 'UniqueIntelligence11', 'UniqueLoseEnergyShieldPerSecond1', 'UniqueLifeLeechExcessToEnergyShield1'];
      /** Soul Tether as the explorer defines it, and three Vaal unique modifiers, one of Fists of Stone beside them. */
      const vaalFiles = (origin: string) => {
        const all = files();
        const items = all['/d/items/items.json'] as ItemSource['items'];
        const mods = all['/d/mods/mods.json'] as ItemSource['mods'];
        const plain = mods.CorruptionMana1!;
        const own = (id: string) => ({ ...plain, generationType: 'Unique', spawnWeights: [], stats: [id], statsMarkup: [id] });

        return {
          ...all,
          '/d/items/items.json': {
            ...items,
            'Metadata/Items/Belts/FourBelt4': { ...items['Heavy Belt']!, implicits: [] },
            'Soul Tether': { ...items["Meginord's Girdle"]!, origin: { id: origin, format: `${origin} {0}` } },
          },
          '/d/mods/mods.json': {
            ...mods,
            ...Object.fromEntries(['BeltImplicitIncreasedCharmDuration1', 'BeltImplicitCharmSlots3', ...OWN].map((id) => [id, own(id)])),
            ...Object.fromEntries(['VaalOne', 'VaalTwo'].map((id) => [id, { ...own(id), tagIds: ['mutatedunique_vaal'] }])),
            HandWrapsVaal: { ...own('HandWrapsVaal'), generationType: 'Prefix', tagIds: ['mutatedunique_vaal'] },
          },
        };
      };
      const vaalSelects = (host: HTMLElement) => [...([...host.querySelectorAll('.ui-field')].find((each) => each.textContent?.startsWith('Vaal Cultivation Orb'))?.querySelectorAll('select') ?? [])];

      it('replaces two of its own modifiers at most, corrupts it and writes it into the code', async () => {
        const host = await open('&item=Soul%20Tether', vaalFiles('Vaal'));

        expect(vaalSelects(host)).toHaveLength(4);
        expect([...vaalSelects(host)[1]!.options].map((option) => option.value)).toEqual(['', 'VaalOne', 'VaalTwo']);
        change(vaalSelects(host)[1]!, 'VaalOne');
        await flush();
        expect(window.location.search).toContain('vaal=UniqueIntelligence11%3AVaalOne');
        expect(host.querySelector('.item-tooltip')?.textContent).toContain('Corrupted');
        click(byText(host, '[role=tab]', 'Code'));
        await flush();

        const code = host.querySelector('.detail pre')?.textContent;

        expect(code).toMatch(/assembleItem\(data, \{ unique: "Soul Tether", corrupted: true, explicits: \[\{"id":"UniqueIncreasedEnergyShield2".*\{"id":"VaalOne"/);
        expect(code).not.toContain('newUnique');

        change(vaalSelects(host)[2]!, 'VaalTwo');
        await flush();
        expect(vaalSelects(host).map((select) => select.value)).toEqual(['VaalOne', 'VaalTwo']);
        change(vaalSelects(host)[0]!, '');
        await flush();
        expect(window.location.search).not.toContain('VaalOne');
        expect(vaalSelects(host)).toHaveLength(4);
      });

      it('is not offered on a unique of another origin, and names what a link asks of it as a problem', async () => {
        expect(vaalSelects(await open('&item=Soul%20Tether', vaalFiles('Ezomyte')))).toEqual([]);

        const data = await loadItemSource('/d', fetchers(vaalFiles('Vaal')));
        const problems = (vaal: Record<string, string>) => itemAssembly(data, pickOf({ item: 'Soul Tether', vaal }))?.problems;

        expect(problems({ Gone: 'VaalOne' })).toEqual([]);
        expect(problems({ UniqueIntelligence11: 'Gone' })).toEqual([{ part: 'explicit', index: 1, id: 'Gone', problem: 'not-in-definition' }]);
        // No modifier of the kind in the data: nothing to offer.
        expect(vaalRows({ ...data, mods: Object.fromEntries(Object.entries(data.mods).filter(([id]) => !id.includes('Vaal'))) }, pickOf({ item: 'Soul Tether' }), definitionOf(data, 'Soul Tether')!)).toEqual([]);
      });

      it('offers none twice, and takes one a link names twice off again', async () => {
        const host = await open('&item=Soul%20Tether&vaal=UniqueIntelligence11:VaalOne', vaalFiles('Vaal'));
        const offered = () => vaalSelects(host).map((select) => [...select.options].slice(1).map((option) => option.value));

        expect(offered()).toEqual([['VaalTwo'], ['VaalOne', 'VaalTwo'], ['VaalTwo'], ['VaalTwo']]);

        const twice = await open('&item=Soul%20Tether&vaal=UniqueIntelligence11:VaalOne&vaal=UniqueIncreasedEnergyShield2:VaalOne', vaalFiles('Vaal'));

        expect(vaalSelects(twice).map((select) => select.value)).toEqual(['VaalOne', 'VaalOne']);
        change(vaalSelects(twice)[0]!, '');
        await flush();
        expect(vaalSelects(twice).map((select) => select.value)).toEqual(['', 'VaalOne', '', '']);
        expect(twice.querySelector('.item-tooltip')?.textContent).toContain('Corrupted');
      });

      it('shows the item uncorrupted in the code where the link names a modifier it does not have', async () => {
        const host = await open('&item=Soul%20Tether&vaal=Gone:VaalOne', vaalFiles('Vaal'));

        click(byText(host, '[role=tab]', 'Code'));
        await flush();
        expect(host.querySelector('.detail pre')?.textContent).toContain('newUnique(data, "Soul Tether")');
        expect(host.querySelector('.detail pre')?.textContent).not.toContain('corrupted: true');
      });

      describe('with what its modifiers let in its sockets', () => {
        const AS_GLOVES = 'VaalSoulCoresAsGloves';
        const splendour = SAMPLE_UNIQUES.find(({ unique }) => unique === "Atziri's Splendour")!;
        /** Atziri's Splendour, a soul core of body armours and one of gloves. */
        const splendourFiles = () => {
          const all = vaalFiles('Vaal');
          const items = all['/d/items/items.json'] as ItemSource['items'];
          const mods = all['/d/mods/mods.json'] as ItemSource['mods'];
          const plain = { ...mods.VaalOne!, tagIds: [] };
          const core = (itemClass: string) => rune({ type: 'Soul Core', slotClasses: { [itemClass]: [itemClass] }, slotFlags: { [itemClass]: null } });

          return {
            ...all,
            '/d/items/items.json': {
              ...items,
              'Metadata/Items/Armours/BodyArmours/FourBodyStrDexInt2': { ...items['Crest Shield']!, itemClass: 'Body Armour', height: 3, implicits: [] },
              [splendour.unique]: items['Soul Tether']!,
            },
            '/d/mods/mods.json': {
              ...mods,
              ...Object.fromEntries(splendour.explicits.map(({ id }) => [id!, { ...plain, stats: [id!], statsMarkup: [id!] }])),
              [AS_GLOVES]: { ...mods.VaalOne!, rolls: [{ stat: 'local_soul_core_gain_benefits_from_gloves_as_well', min: 1, max: 1, displayMin: null, displayMax: null }] },
            },
            '/d/runes/meta.json': { patch: '1.0.0.3.3' },
            '/d/runes/stat-descriptions.json': runeDescriptionsJson(),
            '/d/runes/runes.json': { 'Body Core': core('Body Armour'), 'Glove Core': core('Gloves') },
          };
        };
        const loaded = async () => {
          const all = splendourFiles();

          return { data: await loadItemSource('/d', fetchers(all)), runes: all['/d/runes/runes.json'] };
        };
        const sockets = ['Glove Core', 'Body Core', null, null, null, null];

        it('keeps the item with an augment a Vaal modifier lets in, and takes it out with the modifier', async () => {
          const { data, runes } = await loaded();
          const pick = pickOf({ item: splendour.unique, sockets, vaal: { UniqueAllResistances27: AS_GLOVES } });

          expect(itemAssembly(data, pick, runes)).toMatchObject({ item: { corrupted: true, sockets }, problems: [] });
          expect(vaalRows(data, pick, splendour)).toHaveLength(6);
          expect(withUnique(data, pick, { vaal: {} }, splendour, runes)).toEqual({ ...pick, vaal: {}, sockets: [null, 'Body Core', null, null, null, null] });
          // Until the augments load, none is known not to go in.
          expect(withUnique(data, pick, { vaal: {} }, splendour, null).sockets).toEqual(sockets);
        });

        it('drops the Vaal modifier of one another option takes away', async () => {
          const { data, runes } = await loaded();
          const pick = pickOf({ item: splendour.unique, vaal: { UniqueAtziriSplendourArmourEvasionAndEnergyShield1: 'VaalOne', UniqueAllResistances27: 'VaalTwo' } });

          expect(withUnique(data, pick, { picks: { defence: 'evasion' } }, splendour, runes)).toMatchObject({ picks: { defence: 'evasion' }, vaal: { UniqueAllResistances27: 'VaalTwo' } });
        });

        it('writes both into the link as they are picked', async () => {
          const search = `&item=Atziri%27s%20Splendour&socket=Glove%20Core&vaal=UniqueAllResistances27:${AS_GLOVES}&vaal=UniqueAtziriSplendourArmourEvasionAndEnergyShield1:VaalOne`;
          const host = await open(search, splendourFiles());
          const defence = [...host.querySelectorAll('.ui-field')].find((field) => field.textContent?.startsWith('Defence'))!.querySelector('select')!;

          change(defence, 'evasion');
          await flush();
          expect(window.location.search).not.toContain('VaalOne');
          expect(window.location.search).toContain('socket=Glove');
          change(vaalSelects(host).find((select) => select.value === AS_GLOVES)!, '');
          await flush();
          expect(window.location.search).not.toContain('Glove');
        });
      });

      it('has the choices of a unique in the code beside its Vaal modifiers', () => {
        const splendour = SAMPLE_UNIQUES.find((each) => each.unique === "Atziri's Splendour")!;
        const code = uniqueCode({ ...pickOf({ picks: { slot: 'gloves' } }), item: splendour.unique }, splendour, '1.0.0.3.3', {}, false, [{ id: 'VaalOne', values: [1] }]);

        expect(code).toContain('{ unique: "Atziri\'s Splendour", picks: {"slot":"gloves"}, corrupted: true, explicits: [{"id":"VaalOne","values":[1]}] }');
      });
    });

    it('draws a unique the explorer defines in its foil frame', async () => {
      const host = await open('&item=Tabula%20Rasa', { ...served(), ...jewelSheetFiles() });

      click(chip(host, 'foil'));
      expect(window.location.search).toContain('foil=1');
      expect(chip(host, 'foil')?.getAttribute('aria-pressed')).toBe('true');
    });
  });

  it('sets the item level, the view and the quality; Alt shows the advanced view while held', async () => {
    const host = await open('&item=FourWand1&rarity=magic&mod=IncreasedMana1:11');
    const level = () => host.querySelector<HTMLInputElement>('.item-crafter input[type=number]')!;

    change(level(), '75');
    act(() => level().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(window.location.search).toContain('ilvl=75');
    change(level(), '0');
    expect(level().value).toBe('1');
    act(() => level().dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(host.querySelector('.item-tooltip .poe2-tooltip__edge--left')).toBeNull();
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt' })));
    expect(host.querySelector('.item-tooltip .poe2-tooltip__edge--left')?.textContent).toBe('Prefix');
    expect(host.querySelector('.item-tooltip .poe2-tooltip__edge--right')?.textContent).toBe('T2');
    act(() => window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' })));
    click(chip(host, 'advanced (Alt)'));
    click(chip(host, '20% quality'));
    expect(window.location.search).toContain('alt=1&quality=20');
    expect(tooltipText(host)).toContain('Wand: Item Level 1');
    click(chip(host, 'advanced (Alt)'));
    click(chip(host, '20% quality'));
    expect(window.location.search).not.toContain('alt=1');

    // A belt takes no quality: no chip.
    const belt = await open('&item=Heavy%20Belt');

    expect([...belt.querySelectorAll('.item-crafter .kinds button')].map((button) => button.textContent)).toEqual(['advanced (Alt)', 'mirrored', "Hinekora's Lock"]);
  });

  it('has no chip of the problems for a line of text alone, which is marked without it', () => {
    const text = { severity: 'warning', code: 'unverified-mod', path: 'explicits[0]' } as const;
    const shown = (problems: Parameters<typeof ProblemsChip>[0]['problems']) => render(<ProblemsChip problems={problems} pressed={false} onClick={() => {}} />).textContent;

    expect(shown([text])).toBe('');
    expect(shown([text, { severity: 'error', code: 'unknown-id', path: 'explicits[1]' }])).toBe('show problems (1)');
  });

  it('shows in the tooltip what is wrong with its input, with a chip only where something is', async () => {
    const files = served();
    const items = files['/d/items/items.json'] as Record<string, object>;
    const odd = { ...items[ID.wand], rarity: 'unique', name: 'Odd', itemId: null, implicits: ['Gone'] };
    const host = await open('&item=Odd', { ...files, '/d/items/items.json': { ...items, Odd: odd } });

    expect(tooltipText(host)).not.toContain('Unknown mod');
    click(chip(host, 'show problems (1)'));
    expect(window.location.search).toContain('item=Odd&problems=1');
    expect(tooltipText(host)).toContain('Unknown mod: Gone');
    click(byText(host, '[role=tab]', 'Code'));
    expect(host.querySelector('.detail pre')?.textContent).toContain(', showProblems: true');
    click(chip(host, 'show problems (1)'));
    expect(window.location.search).not.toContain('problems');
    expect(tooltipText(host)).not.toContain('Unknown mod');

    // Nothing to show on another item: its chip is there only to turn it off.
    const wand = await open('&item=FourWand1&problems=1');

    click(chip(wand, 'show problems (0)'));
    expect(chip(wand, 'show problems (0)')).toBeUndefined();
  });

  it("sets one roll of a mod of two, the other kept, and names the rarity and the slot, or none, in the panel", async () => {
    const host = await open('&item=FourWand1&rarity=magic&mod=Hybrid1:7/6');

    change(host.querySelectorAll<HTMLInputElement>('.item-mod-list input')[1]!, '5');
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=Hybrid1%3A7%2F5');
    expect([...host.querySelectorAll('.detail .badges > *')].map((badge) => badge.textContent)).toEqual(['magic', 'Wand']);

    const orb = await open('&item=Orb');

    expect([...orb.querySelectorAll('.detail .badges > *')].map((badge) => badge.textContent)).toEqual(['normal', 'not gear']);
  });

  it("puts an augment in a socket as item-core lets it, keeps it in the URL, and shows it in the tooltip and the panel", async () => {
    const host = await open('&item=Crest%20Shield');
    const socketSelect = () => host.querySelector<HTMLSelectElement>('.item-sockets select')!;

    expect([...socketSelect().options].map((option) => option.textContent)).toEqual(['Socket 1: empty', 'Desert Rune']);
    expect(host.querySelectorAll('.item-sockets select')).toHaveLength(2);
    change(socketSelect(), RUNE.desert);
    await flush();
    expect(window.location.search).toContain(`socket=${encodeURIComponent(RUNE.desert)}&socket=`);
    expect(tooltipText(host)).toContain('+14% to Fire Resistance');
    expect(byText(host, '.detail *', "ItemInstance · item-core's item for the pick")).toBeTruthy();

    change(socketSelect(), '');
    expect(window.location.search).not.toContain('socket=');

    // Another item starts with empty sockets.
    change(socketSelect(), RUNE.desert);
    click(host.querySelector<HTMLElement>('.item-head button')!);
    expect(window.location.search).toBe('?sheet=items');
  });

  it('reads the augments back from the rune lines of copied text, and puts the one picked in the sockets', async () => {
    // What writes the rune's line: rune-extractor's descriptions.
    const files = {
      ...served(),
      '/d/runes/stat-descriptions.json': {
        blocks: [{ stats: ['base_fire_damage_resistance_%'], lines: ['# "{0:+d}% to Fire Resistance"'], order: 1 }],
        stats: { 'base_fire_damage_resistance_%': 0 },
      },
    };
    const host = await open('&item=Crest%20Shield', files);
    const box = () => host.querySelector<HTMLTextAreaElement>('.rune-lines textarea')!;
    const found = () => host.querySelector('.rune-lines')!.textContent;

    await flush();
    expect(found()).toBe('Rune lines of its copied text (Ctrl+C)');
    change(box(), '+14% to Fire Resistance (rune)\n\n');
    expect(found()).toContain('1 way(s) to make them (augmentsFromLines):');
    click(byText(host, '.rune-lines button', 'Desert Rune')!);
    await flush();
    expect(window.location.search).toContain(`socket=${encodeURIComponent(RUNE.desert)}&socket=`);
    change(box(), '+99% to Fire Resistance (rune)');
    expect(found()).toContain('No augments make these lines (augmentsFromLines).');
    expect(host.querySelector('.rune-lines button')).toBeNull();
  });

  it("says why a link makes no item the game can have, shows its base, and waits for the augments before offering any", async () => {
    const linked = await open(`&item=Crest%20Shield&socket=Odd%20Rune&socket=${encodeURIComponent(RUNE.desert)}`);

    expect(linked.querySelector('.item-problems')?.textContent).toBe("The pick makes no item the game can have (item-core's assembleItem): socket 0 Odd Rune unknown");
    expect(linked.querySelectorAll('.item-sockets select')).toHaveLength(0);

    const files = served();

    delete files['/d/runes/runes.json'];
    const waiting = await open('&item=Crest%20Shield', files);

    expect(waiting.querySelector('.item-crafter')?.textContent).toContain('Loading the augments...');
  });

  it("gives gloves a jewel socket once Cadigan's Epiphany goes in, and puts in it the jewels item-core lets in", async () => {
    const files = { ...served(), ...jewelSheetFiles() };
    const host = await open(`&item=${ID.mitts}&rarity=rare`, files);

    change(host.querySelector<HTMLSelectElement>('.item-sockets select')!, RUNE.epiphany);
    await flush();
    expect(window.location.search).toContain(`socket=${encodeURIComponent(RUNE.epiphany)}`);
    expect(byText(host, '.item-crafter *', "destroyed by Cadigan's Epiphany")).toBeTruthy();

    const jewelSelect = () => host.querySelector<HTMLSelectElement>('.item-sockets select')!;

    expect([...jewelSelect().options].map((option) => option.textContent)).toEqual(['Jewel socket 1: empty', 'Rare Ruby', 'Rare Emerald', 'Rare Sapphire']);
    change(jewelSelect(), ID.ruby);
    await flush();
    expect(window.location.search).toContain(`jewel=${encodeURIComponent(ID.ruby)}`);
    expect(jewelSelect().value).toBe(ID.ruby);
    change(jewelSelect(), '');
    expect(window.location.search).not.toContain('jewel=');

    // Taken out, the gloves have their socket back and no jewel socket.
    change(jewelSelect(), ID.ruby);
    click(chip(host, 'take it out')!);
    expect(window.location.search).not.toContain('socket=');
    expect(window.location.search).not.toContain('jewel=');
    expect(host.querySelector('.item-sockets select')?.textContent).toContain('Socket 1: empty');
  });

  it("picks a defined unique's options in the editor, keeps them in the URL and shows its definition", async () => {
    const files = { ...served(), ...jewelSheetFiles() };
    const host = await open('&item=Grand%20Spectrum', files);
    const choice = () => host.querySelector<HTMLSelectElement>(`.item-crafter select[aria-labelledby="${byText(host, '.item-crafter .ui-label', 'Jewel')!.id}"]`)!;

    expect([...choice().options].map((option) => option.textContent)).toEqual(['Ruby', 'Emerald', 'Sapphire']);
    change(choice(), 'emerald');
    await flush();
    expect(window.location.search).toContain('pick=jewel%3Aemerald');
    expect(host.textContent).toContain("made by item-core's newUnique from the explorer's own definition of it");
    expect(byText(host, '.detail *', 'UniqueDefinition · the explorer')).toBeTruthy();
    // How many count on the passive tree, and the jewel as a socket of it holds it.
    expect(byText(host, '.item-facts', 'Counts at most')!.textContent).toBe('Counts at most 3 times on the passive tree');
    expect(byText(host, '.detail *', 'JewelInfo · tooltip-core')).toBeTruthy();
    // A unique from its definition takes the quality its base does: Tabula Rasa's Garment, 20%.
    const tabula = await open('&item=Tabula%20Rasa', files);

    expect(chip(tabula, '20% quality')).toBeDefined();
    expect(byText(tabula, '.detail *', 'JewelInfo · tooltip-core')).toBeFalsy();
    expect(chip(host, '20% quality')).toBeUndefined();
    // Another item drops the picks.
    click(host.querySelector<HTMLElement>('.item-head button')!);
    expect(window.location.search).toBe('?sheet=items');
  });

  it("shows a unique by the name the game shows with its id, its name in the game's data, and finds it by either", async () => {
    const files = { ...served(), ...jewelSheetFiles() };
    const host = await open(`&item=${encodeURIComponent("Sekhema's Resolve Fire")}`, files);

    expect(host.querySelector('.item-head h2')?.textContent).toBe("Safrin's Resolve");
    expect(host.querySelector('.detail .gem-key')?.textContent).toBe("Sekhema's Resolve Fire");
    const entries = itemEntries(await loadItemSource('/d', fetchers(jewelSheetFiles())));

    expect(['sekhema', 'safrin'].map((query) => findItems(entries, { query, gear: false, categories: new Set(), rarities: new Set() }).map(({ name }) => name))).toEqual([["Safrin's Resolve"], ["Safrin's Resolve"]]);
  });

  it("states the slot a base goes in, its sockets, size and quality, and nothing for what goes in no slot", async () => {
    const facts = async (item: string) => (await open(`&item=${encodeURIComponent(item)}`)).querySelector('.detail .item-facts')?.textContent ?? null;

    expect(await facts(ID.wand)).toBe('Weapon slot · 1 socket, 3 at most · 1x3 cells · quality up to 20%, 30% at most');
    expect(await facts('Heavy Belt')).toBe('Belt slot · 0 sockets · 2x1 cells · no quality');
    expect(await facts('Orb')).toBeNull();
    expect(await facts("Meginord's Girdle")).toBeNull();
  });

  it("offers the bases of the item's name a player's item can be on, each told by its skills and implicits, and draws the one picked", async () => {
    const known = await source();
    const data = { ...known, items: withNamesakes(known.items) };
    const wand = data.items[ID.wand]!;

    expect(namesakes(data, wand)).toEqual([ID.wand, 'FourWand2']);
    expect(namesakes(data, data.items['Heavy Belt']!)).toEqual([]);
    expect(namesakes(data, wand).map((id) => toldApart(data, id))).toEqual(['Ice Nova · FourWand1', 'Has (1-3) Charm Slots']);
    expect([baseLabel(data, ID.wand), baseLabel(data, 'Heavy Belt')]).toEqual(['Withered Wand · Ice Nova · FourWand1', 'Heavy Belt']);
    // One of no skill and no implicit the data writes: its id.
    expect(toldApart({ ...data, mods: {} }, 'FourWand2')).toBe('FourWand2');
    // The list tells them apart too, two of the same skill by their ids.
    expect(itemEntries(data).filter(({ name }) => name === 'Withered Wand').map(({ detail }) => detail)).toEqual(['Wand · Ice Nova · FourWand1', 'Wand · Has (1-3) Charm Slots', 'Wand · Ice Nova · FourWandUnique1']);
    // No player's item is on the one only a unique is on.
    expect(craftable(data.items.FourWandUnique1!)).toBe(false);
    // The base the item is put together on, a unique's too; without an item, the pick's.
    expect(builtBase(data, wand, { base: 'FourWand2', rarity: 'unique', unique: 'X', sockets: [] }).icon).toBe('Art/WandOther.dds');
    expect(builtBase(data, wand, null)).toBe(wand);

    const host = await open(`&item=FourWand1&socket=&socket=${encodeURIComponent(RUNE.iron)}`, { ...served(), '/d/items/items.json': data.items });
    const select = host.querySelector<HTMLSelectElement>(`.item-crafter select[aria-labelledby="${byText(host, '.item-crafter .ui-label', 'Base')!.id}"]`)!;

    expect([...select.options].map((option) => [option.value, option.textContent])).toEqual([[ID.wand, 'Ice Nova · FourWand1'], ['FourWand2', 'Has (1-3) Charm Slots']]);
    // Its sockets anew, as another item's.
    change(select, 'FourWand2');
    expect(window.location.search).toBe('?sheet=items&item=FourWand2');
    expect(host.querySelector<HTMLImageElement>('.item-art')!.src).toContain('WandOther');
    expect(host.querySelector('.item-head h2')?.textContent).toBe('Withered Wand');
  });

  it('drops the mods that no longer go on when the item is made magic, or its item level lowered', async () => {
    const host = await open('&item=FourWand1&rarity=rare&mod=IncreasedMana2:20&mod=Rarity1:8&mod=CastSpeed1:10');

    click(byText(host, '.item-crafter [role=radio]', 'Magic'));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=IncreasedMana2%3A20&mod=CastSpeed1%3A10');
    const level = host.querySelector<HTMLInputElement>('.item-crafter input[type=number]')!;

    // While it is typed, the pick stays as it is, the item whole; set (Enter, or the field left), the mods above it go.
    change(level, '5');
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=IncreasedMana2%3A20&mod=CastSpeed1%3A10');
    expect(host.querySelector('.item-problems')).toBeNull();
    act(() => level.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })));
    expect(window.location.search).toContain('IncreasedMana2');
    act(() => level.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=CastSpeed1%3A10&ilvl=5');
    // Left with nothing typed, it changes nothing.
    act(() => level.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=CastSpeed1%3A10&ilvl=5');
    change(level, '1');
    act(() => level.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=magic&mod=CastSpeed1%3A10&ilvl=1');
  });

  it("repairs a link that makes no item: an unknown mod taken off, a stale pick changed; another item takes the quality it can", async () => {
    const files = { ...served(), ...jewelSheetFiles() };
    const stale = await open('&item=FourWand1&rarity=rare&mod=RemovedMod1:5&mod=IncreasedMana1:11', files);

    expect(stale.querySelector('.item-problems')?.textContent).toContain('explicit 0 RemovedMod1 unknown');
    expect(byText(stale, '.item-mod-list li', 'RemovedMod1')?.textContent).toContain('unknown');
    click(stale.querySelector<HTMLElement>('button[aria-label="Remove RemovedMod1"]')!);
    expect(window.location.search).toBe('?sheet=items&item=FourWand1&rarity=rare&mod=IncreasedMana1%3A11');
    expect(stale.querySelector('.item-problems')).toBeNull();

    // A pick its definition no longer offers: the choice still there, at its first option; the panel draws.
    const spectrum = await open('&item=Grand%20Spectrum&pick=jewel:gone', files);
    const choice = spectrum.querySelector<HTMLSelectElement>(`.item-crafter select[aria-labelledby="${byText(spectrum, '.item-crafter .ui-label', 'Jewel')!.id}"]`)!;

    expect(spectrum.querySelector('.item-problems')?.textContent).toContain('pick jewel:gone unknown');
    expect(choice.value).toBe('ruby');
    expect(byText(spectrum, '.detail *', 'UniqueDefinition · the explorer')).toBeTruthy();
    change(choice, 'emerald');
    expect(window.location.search).toContain('pick=jewel%3Aemerald');
    expect(spectrum.querySelector('.item-problems')).toBeNull();

    // A wand at 20% quality, then a belt that takes none: none; then gloves that take 20%: kept at what it is.
    const wand = await open('&item=FourWand1&quality=20', files);

    click(byText(wand, '.item-row .name', 'Heavy Belt')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items&item=Heavy+Belt');
    expect(wand.querySelector('.item-problems')).toBeNull();
    // A unique the explorer defines takes its base's: Tabula Rasa's Garment, 20%.
    const again = await open('&item=FourWand1&quality=20', files);

    click(byText(again, '.item-row .name', 'Tabula Rasa')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items&item=Tabula+Rasa&quality=20');
  });

  it("keeps a rarity the next item can have, and drops one it cannot", async () => {
    const host = await open('&item=FourWand1&rarity=magic&mod=IncreasedMana1:11');

    click(byText(host, '.item-row .name', 'Life Flask')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items&item=Life+Flask&rarity=magic');
    expect([...host.querySelectorAll('.item-crafter [role=radio]')].map((radio) => radio.textContent)).toEqual(['Normal', 'Magic']);
    click(byText(host, '.item-row .name', 'Withered Wand')?.closest('button'));
    click(byText(host, '.item-crafter [role=radio]', 'Rare'));
    click(byText(host, '.item-row .name', 'Life Flask')?.closest('button'));
    expect(window.location.search).toBe('?sheet=items&item=Life+Flask');
  });

  it("shows the item's tabs: its entry and icons, its mods, its tooltip with the input, the code and the docs", async () => {
    const host = await open('&item=Crest%20Shield');
    const tab = (label: string) => click(byText(host, '[role=tab]', label));
    const pre = () => host.querySelector('.detail pre')?.textContent;

    expect([...host.querySelectorAll('.detail .badges > *')].map((badge) => badge.textContent)).toEqual(['normal', 'Shield']);
    expect([...host.querySelectorAll('.detail .gem-key')].map((line) => line.textContent)).toEqual(['Crest Shield', 'Shield']);
    expect(pre()).toContain('"gearCategory": "Shield"');
    expect([...host.querySelectorAll('.detail .art-strip img')].map((img) => img.getAttribute('src'))).toEqual(['/d/items/icons/Art/2DArt/SkillIcons/Block.png']);
    tab('Mods');
    expect(pre()).toBe('{}');
    tab('Tooltip');
    expect(host.querySelector('.detail')?.textContent).toContain('"modLadders": "8 rungs: mod-ladders.json"');
    tab('Code');
    expect(pre()).toContain('extractItems(source)');
    tab('Docs');
    expect(host.querySelector('.detail')?.textContent).toContain('addableMods');
  });

  it('gives what the item does by stat id, each total with what it is made of', async () => {
    const host = await open('&item=FourWand1&rarity=rare&mod=IncreasedMana1:11');

    click(byText(host, '[role=tab]', 'Stats'));
    const mana = [...host.querySelectorAll('.stat-breakdown details')].find((row) => row.textContent?.includes('IncreasedMana1'));

    expect(mana?.querySelector('summary b')?.textContent).toBe('11');
    expect([...mana!.querySelectorAll('li')].map((row) => row.textContent)).toEqual(['explicit IncreasedMana111']);
    // A unique the explorer does not define: its mods are not known.
    const unique = await open("&item=Meginord's%20Girdle");

    click(byText(unique, '[role=tab]', 'Stats'));
    expect(unique.querySelector('.detail .caption')?.textContent).toContain('No stats');
    expect(unique.querySelector('.stat-breakdown')).toBeNull();
  });

  it("keeps each stat's sources apart, those of one stat together", () => {
    const from = (stat: string, value: number, id: string) => ({ stat, value, source: id });
    const host = render(<StatBreakdown stats={[from('mana', 11, 'first'), from('life', 5, 'second'), from('mana', 4, 'third')]} nameOf={(id) => id} />);

    expect([...host.querySelectorAll('summary')].map((row) => row.textContent)).toEqual(['mana15', 'life5']);
    expect([...host.querySelectorAll('ul')].map((list) => [...list.querySelectorAll('li')].map((row) => row.textContent))).toEqual([['first11', 'third4'], ['second5']]);
  });

  it("lists what goes to the passives in a jewel's radius apart, in no total", () => {
    const life = { stat: 'life', value: 5, source: 'own' };
    const host = render(<StatBreakdown stats={[life, { ...life, value: 2, source: 'radius', radiusPassives: 'small' }]} nameOf={(id) => id} />);

    expect([...host.querySelectorAll('summary')].map((row) => row.textContent)).toEqual(['life5']);
    expect([...host.querySelectorAll('li')].map((row) => row.textContent)).toEqual(['own5', 'life · small · radius2']);
  });

  it('names what gives a stat', () => {
    expect(statSourceName({ kind: 'augment', id: RUNE.iron, socket: 1 })).toBe(`socket 2: ${RUNE.iron}`);
    expect(statSourceName({ kind: 'jewel', socket: 0, source: { kind: 'explicit', id: 'Strength1', index: 0 } })).toBe('jewel 1: explicit Strength1');
  });

  it("says when the item is not in the data, when a unique's mods are not, and while the tooltip data loads", async () => {
    const missing = await open('&item=Nope');

    expect(missing.querySelector('.item-stage .caption')?.textContent).toBe('The data has no item Nope.');
    expect(missing.querySelector('.detail h2')?.textContent).toBe('No item Nope');

    const unique = await open("&item=Meginord's%20Girdle");

    expect(unique.querySelector('.item-stage')?.textContent).toContain("A unique's mods are not in the game's data");
    expect(unique.querySelector('.detail .badges > *')?.textContent).toBe('unique');
    // A unique takes no mods: no rarity to pick.
    expect(unique.querySelector('.item-crafter [role=radiogroup]')).toBeNull();
    // Its stash flags and its variants' art, one without art an empty square.
    expect(unique.querySelector('.item-stage')?.textContent).toContain('Stash tab · its empty slot hidden in the league (showIfEmpty)');
    expect(unique.querySelector('.item-stage')?.textContent).toContain('Variants · 2, the first its icon (variants)');
    expect([...unique.querySelectorAll('.item-variants > *')].map((variant) => variant.getAttribute('title'))).toEqual([
      'Variant 1 · hidden in the league',
      'Variant 2 · hidden in Standard and the league',
    ]);
    expect(unique.querySelector('.item-variants img')?.getAttribute('src')).toContain('MeginordAlt');

    // A unique shown everywhere, with one variant: the flags alone; a base: neither.
    const files = served();
    const items = files['/d/items/items.json'] as Record<string, object>;

    items.Lone = { ...items["Meginord's Girdle"], showIfEmpty: { standard: true, league: true }, variants: [{ icon: null, showIfEmpty: { standard: true, league: true } }] };
    const lone = await open('&item=Lone', files);

    expect(lone.querySelector('.item-stage')?.textContent).toContain('Stash tab · its empty slot shown in Standard and the league (showIfEmpty)');
    expect(lone.querySelector('.item-variants')).toBeNull();
    expect((await open('&item=Heavy%20Belt')).querySelector('.item-stage')?.textContent).not.toContain('Stash tab');

    const waiting = await open('&item=Heavy%20Belt', served(false));

    expect(waiting.querySelector('.item-stage .caption')?.textContent).toBe('Loading the tooltip data...');
  });

  it('says why the tooltip did not build, and keeps the sheet', async () => {
    const data = tooltipsJson();

    delete (data.frames as Record<string, unknown>).Normal;
    const host = await open('&item=Heavy%20Belt', { ...served(), '/d/tooltips/tooltips.json': data });

    expect(host.querySelector('.item-stage .caption')?.textContent).toBe('The tooltip did not build: TooltipInputError: no item frame "Normal"');
    click(byText(host, '[role=tab]', 'Tooltip'));
    expect(host.querySelector('.detail .caption')?.textContent).toContain('buildTooltip failed');
  });

  it("opens the gem's tooltip on the skill an item grants, the gems loaded for such an item only", async () => {
    const asked: string[] = [];
    const files = { ...served(), ...gemFiles() };
    const recording: Fetchers = { ...fetchers(files), json: (url) => (asked.push(url), fetchers(files).json(url)) };

    window.history.replaceState(null, '', '/?sheet=items&item=Heavy%20Belt');
    const host = render(<App base="/d" fetchers={recording} />);

    await flush();
    expect(asked.some((url) => url.startsWith('/d/gems/'))).toBe(false);
    click(byText(host, '.item-row .name', 'Withered Wand')?.closest('button'));
    await flush();
    expect(asked).toContain('/d/gems/gems.json');
    const link = byText(host, '.item-tooltip .poe2-tooltip__keyword', 'Level (1-20) Ice Nova')!;

    act(() => link.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })));
    expect(host.querySelector('.item-tooltip .poe2-tooltip__popup .poe2-tooltip__title')?.textContent).toBe('Ice Nova');
  });

  it('says how to generate the data when it does not load', async () => {
    const host = await open('', {});

    expect(host.textContent).toContain('The items data did not load: Error: missing /d/items/meta.json');
  });
});
