/** Gloves on Fists of Stone, which a Martial Artist's turn into while worn. */

import { describe, expect, it } from 'vitest';

import { assembleItem, isTransformed, itemDefinition, newUnique, uniqueModProblems } from '../src/index';
import type { AssembleData, AssembleMod, CoreBase, ItemParts, ItemPartsError } from '../src/index';

const base = (itemClass: string | null, extra: Partial<CoreBase> = {}): CoreBase => ({ itemClass, classFlags: ['ARMOUR'], maxSockets: 1, maxQuality: 20, modDomain: 'Item', tags: ['default'], ...extra });

const mod = (generationType: string, family: string, min: number, max: number, transformedFrom?: string | null): AssembleMod => ({
  domain: 'Item', group: family, tier: 1, level: 1, generationType, families: [family],
  rolls: [{ stat: family, min, max }],
  spawnWeights: [{ tag: 'default', weight: transformedFrom === undefined ? 1 : 0 }],
  ...(transformedFrom !== undefined && { transformedFrom }),
});

const ordinary = ['A', 'B', 'C', 'D'];

const DATA: AssembleData = {
  items: {
    Mitts: base('Gloves', { baseVariants: [{ ...base('Gloves'), id: 'Mitts2' }] }),
    Bracers: base('Gloves'),
    Sandals: base('Boots'),
    Fists: base('Gloves', { implicits: ['WrapImplicit'] }),
    Caress: { ...base(null), rarity: 'unique', variants: [null, null] },
    Stride: { ...base(null), rarity: 'unique' },
  },
  augments: {},
  mods: {
    ...Object.fromEntries(ordinary.map((id) => [id, mod('Prefix', id, 1, 5)])),
    // Every one of them is of one family there, and one a suffix.
    ...Object.fromEntries(ordinary.map((id) => [`Wrap${id}`, mod(id === 'A' ? 'Suffix' : 'Prefix', 'Defences', 10, 20, id)])),
    // Two desecrated ones, which are of the ordinary domain there.
    ...Object.fromEntries(['Abyss', 'Lord'].flatMap((id) => [[id, { ...mod('Suffix', id, 1, 5), domain: 'Unveiled' }], [`Wrap${id}`, mod('Suffix', id, 10, 20, id)]])),
    WrapGone: mod('Suffix', 'Gone', 1, 1, 'Gone'),
    WrapImplicit: mod('Unique', 'Implicit', 3, 3, null),
    Speed: mod('Unique', 'Speed', 10, 15),
    WrapSpeed: mod('Unique', 'Speed', 13, 20, 'Speed'),
    Life: mod('Unique', 'Life', 40, 60),
    WrapLife: mod('Unique', 'Life', 7, 9, 'Life'),
    Lonely: mod('Unique', 'Lonely', 1, 2),
  },
  uniques: [
    {
      unique: 'Caress', base: 'Mitts', baseVariant: 'Mitts2', sockets: 2,
      explicits: [{ id: 'Speed', rolls: [[1, 2]] }, { id: 'Life', when: { version: ['now'] } }, { id: 'Lonely' }, { text: 'A line no mod has' }],
      choices: [{ id: 'version', label: 'Version', options: [{ id: 'now', label: 'Now', variant: 1 }, { id: 'before', label: 'Before', base: 'Bracers' }] }],
    },
    { unique: 'Stride', base: 'Sandals', explicits: [{ id: 'Speed' }] },
  ],
  modSources: ['WrapA', 'WrapB', 'WrapC', 'WrapD', 'WrapAbyss', 'WrapLord', 'WrapGone'].map((id) => ({ mod: id, itemClasses: ['Gloves'], bases: ['Fists'], source: 'way of the stonefist' })),
};

function problems(parts: ItemParts): string[] {
  try {
    assembleItem(DATA, parts);
  } catch (error) {
    return (error as ItemPartsError).problems.map(({ part, id, problem }) => [part, id, problem].join(' '));
  }

  return [];
}

describe('isTransformed', () => {
  it('tells the base by its implicits', () => {
    expect(['Fists', 'Mitts'].map((name) => isTransformed(DATA, DATA.items[name]!))).toEqual([true, false]);
    expect(isTransformed({}, DATA.items.Fists!)).toBe(false);
  });
});

describe('itemDefinition', () => {
  it("is the unique's own on its own base, and on one its class does not turn into", () => {
    expect(itemDefinition(DATA, { unique: 'Caress', base: 'Mitts' })).toBe(DATA.uniques![0]);
    expect(itemDefinition(DATA, { unique: 'Stride', base: 'Fists' })).toBe(DATA.uniques![1]);
    expect(itemDefinition(DATA, { unique: 'Caress', base: 'Nothing' })).toBe(DATA.uniques![0]);
    expect(itemDefinition(DATA, { base: 'Fists' })).toBeUndefined();
    expect(itemDefinition(DATA, { unique: 'Nothing', base: 'Fists' })).toBeUndefined();
  });

  it("is read as transformed from data without the unique's own base too", () => {
    const { Fists, Caress } = DATA.items;

    expect(itemDefinition({ ...DATA, items: { Fists: Fists!, Caress: Caress! } }, { unique: 'Caress', base: 'Fists' })?.base).toBe('Fists');
  });

  it('has the transformed mods at their own ranges on Fists of Stone, its sockets and choices kept', () => {
    expect(itemDefinition(DATA, { unique: 'Caress', base: 'Fists' })).toEqual({
      unique: 'Caress', base: 'Fists', sockets: 2, implicits: [{ id: 'WrapImplicit' }],
      explicits: [{ id: 'WrapSpeed' }, { id: 'WrapLife', when: { version: ['now'] } }, { id: 'Lonely' }, { text: 'A line no mod has' }],
      choices: [{ id: 'version', label: 'Version', options: [{ id: 'now', label: 'Now', variant: 1 }, { id: 'before', label: 'Before' }] }],
    });
  });
});

describe('assembleItem on Fists of Stone', () => {
  it('takes a unique pair of gloves with the mods it turned into', () => {
    const made = assembleItem(DATA, { unique: 'Caress', base: 'Fists', explicits: [{ id: 'WrapSpeed', values: [15] }] });

    expect(made).toEqual({
      base: 'Fists', rarity: 'unique', unique: 'Caress', sockets: [null, null], picks: { version: 'now' },
      implicits: [{ id: 'WrapImplicit', values: [3] }],
      explicits: [{ id: 'WrapSpeed', values: [15] }, { id: 'WrapLife', values: [9] }, { id: 'Lonely', values: [2] }],
    });
    expect(uniqueModProblems(DATA, made)).toEqual([]);
    expect(uniqueModProblems(DATA, { ...newUnique(DATA, 'Caress'), base: 'Fists' }).map(({ mod: id, problem }) => `${id} ${problem}`)).toEqual([
      'WrapImplicit missing', 'Speed not-in-definition', 'Life not-in-definition', 'WrapSpeed missing', 'WrapLife missing',
    ]);
  });

  it('refuses its ordinary mods there, the transformed ones on its own base, and a unique that is no pair of gloves', () => {
    expect(problems({ unique: 'Caress', base: 'Fists', explicits: [{ id: 'Speed', values: [1] }] })).toEqual(['explicit Speed not-in-definition']);
    expect(problems({ unique: 'Caress', explicits: [{ id: 'WrapSpeed', values: [15] }] })).toEqual(['explicit WrapSpeed not-in-definition']);
    expect(problems({ unique: 'Stride', base: 'Fists' })).toEqual(['base Fists unique-base']);
  });

  it("counts a rare pair's mods as what they were on the gloves: their families, prefixes and suffixes", () => {
    const wraps = (...ids: string[]) => ids.map((id) => ({ id: `Wrap${id}`, values: [15] }));

    expect(assembleItem(DATA, { base: 'Fists', explicits: wraps('A', 'B', 'C') })).toMatchObject({ rarity: 'rare', explicits: wraps('A', 'B', 'C') });
    // A prefix there too, though a suffix here.
    expect(problems({ base: 'Fists', rarity: 'rare', explicits: wraps('B', 'C', 'D', 'A') })).toEqual(['explicit WrapA limit']);
    expect(problems({ base: 'Mitts', rarity: 'rare', explicits: wraps('B') })).toEqual(['explicit WrapB not-on-base']);
    // Desecrated on the gloves: one, on a rare pair, any number once corrupted.
    expect(assembleItem(DATA, { base: 'Fists', explicits: wraps('Abyss') }).rarity).toBe('rare');
    expect(problems({ base: 'Fists', rarity: 'magic', explicits: wraps('Abyss') })).toEqual(['explicit WrapAbyss not-rare']);
    expect(problems({ base: 'Fists', rarity: 'rare', explicits: wraps('Abyss', 'Lord') })).toEqual(['explicit WrapLord limit']);
    expect(problems({ base: 'Fists', rarity: 'rare', corrupted: true, explicits: wraps('Abyss', 'Lord') })).toEqual([]);
    // Data without the ordinary one: as it is.
    expect(problems({ base: 'Fists', rarity: 'rare', explicits: [{ id: 'WrapGone', values: [1] }] })).toEqual([]);
  });
});
