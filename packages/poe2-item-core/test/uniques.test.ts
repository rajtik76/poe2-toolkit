/** Uniques from the definitions an app supplies, on a small set of bases, mods and definitions shaped as the extractors give them. */

import { describe, expect, it } from 'vitest';

import { checkUniqueDefinitions, newUnique, resolvePicks, socketLimit, uniqueDefinition, uniqueLines, uniqueModProblems, uniqueVariant } from '../src/index';
import type { CoreBase, ItemCoreData, ItemInstance, UniqueDefinition } from '../src/index';

const base = (maxSockets: number, extra: Partial<CoreBase> = {}): CoreBase => ({ name: 'Base', itemClass: 'Body Armour', classFlags: ['ARMOUR'], maxSockets, maxQuality: 20, ...extra });
const unique = (variants = 1): CoreBase => ({ name: 'Unique', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique', variants: Array.from({ length: variants }) });

const SPLENDOUR: UniqueDefinition = {
  unique: 'Splendour',
  base: 'Regalia',
  sockets: 4,
  implicits: [{ id: 'Implicit' }],
  explicits: [
    { id: 'Armour', when: { defence: ['armour'] } },
    { id: 'Shield', when: { defence: ['shield'] } },
    { id: 'Resist', rolls: [[15, 20]] },
    { text: 'A line no mod of the data has' },
  ],
  choices: [{ id: 'defence', label: 'Defence', options: [{ id: 'armour', label: 'Armour' }, { id: 'shield', label: 'Energy Shield', base: 'Robe', variant: 1 }] }],
};

const DATA: ItemCoreData = {
  items: { Regalia: base(2), Robe: base(2), Splendour: unique(2), Plain: unique(), 'Iron Ring': base(0) },
  augments: {},
  mods: {
    Implicit: { rolls: [{ stat: 'base_life', min: 5, max: 10 }] },
    Armour: { rolls: [{ stat: 'local_armour_+%', min: 200, max: 300 }] },
    Shield: { rolls: [{ stat: 'local_energy_shield_+%', min: 100, max: 150 }] },
    Resist: { rolls: [{ stat: 'resist', min: 10, max: 20 }] },
    Two: { rolls: [{ stat: 'a', min: 1, max: 2 }, { stat: 'b', min: 3, max: 4 }] },
  },
  uniques: [SPLENDOUR, { unique: 'Plain', base: 'Regalia', explicits: [] }],
};

describe('uniqueDefinition and resolvePicks', () => {
  it("finds a unique's definition by its key, none for another", () => {
    expect(uniqueDefinition(DATA, 'Splendour')).toBe(SPLENDOUR);
    expect(uniqueDefinition(DATA, 'Nothing')).toBeUndefined();
    expect(uniqueDefinition({}, 'Splendour')).toBeUndefined();
  });

  it('picks each choice its first option, or the one named, and refuses one it does not offer', () => {
    expect(resolvePicks(SPLENDOUR)).toEqual({ defence: 'armour' });
    expect(resolvePicks(SPLENDOUR, { defence: 'shield' })).toEqual({ defence: 'shield' });
    expect(resolvePicks({ ...SPLENDOUR, choices: [{ id: 'empty', label: 'Empty', options: [] }] })).toEqual({});
    expect(() => resolvePicks(SPLENDOUR, { slot: 'helmet' })).toThrow('Splendour offers no choice slot');
    expect(() => resolvePicks(SPLENDOUR, { defence: 'evasion' })).toThrow("Splendour's choice defence has no option evasion");
  });
});

describe('uniqueLines', () => {
  it('gives the lines that come with the options picked, text lines too', () => {
    expect(uniqueLines(SPLENDOUR)).toEqual({
      implicits: [{ id: 'Implicit' }],
      explicits: [{ id: 'Armour', when: { defence: ['armour'] } }, { id: 'Resist', rolls: [[15, 20]] }, { text: 'A line no mod of the data has' }],
    });
    expect(uniqueLines(SPLENDOUR, { defence: 'shield' }).explicits[0]).toEqual({ id: 'Shield', when: { defence: ['shield'] } });
    expect(uniqueLines({ unique: 'Plain', base: 'Regalia', explicits: [] })).toEqual({ implicits: [], explicits: [] });
  });
});

describe('uniqueVariant', () => {
  it('gives the art variant the options picked show, none where none names one', () => {
    expect(uniqueVariant(SPLENDOUR, { defence: 'shield' })).toBe(1);
    expect(uniqueVariant(SPLENDOUR)).toBeNull();
  });
});

describe('newUnique', () => {
  it('makes a unique on its base at the options picked, its mods at the top of their ranges, its sockets its own', () => {
    expect(newUnique(DATA, 'Splendour')).toEqual({
      base: 'Regalia',
      rarity: 'unique',
      unique: 'Splendour',
      sockets: [null, null, null, null],
      picks: { defence: 'armour' },
      implicits: [{ id: 'Implicit', values: [10] }],
      explicits: [
        { id: 'Armour', values: [300] },
        { id: 'Resist', values: [20] },
      ],
    });
    // An option that puts it on another base.
    expect(newUnique(DATA, 'Splendour', { defence: 'shield' })).toMatchObject({ base: 'Robe', explicits: [{ id: 'Shield', values: [150] }, { id: 'Resist', values: [20] }] });
  });

  it('gives a unique without choices or mods none, its base its sockets', () => {
    expect(newUnique(DATA, 'Plain')).toEqual({ base: 'Regalia', rarity: 'unique', unique: 'Plain', sockets: [null, null] });
  });

  it('throws for a unique without a definition, and for a definition naming a mod the data lacks', () => {
    expect(() => newUnique(DATA, 'Nothing')).toThrow('no definition of Nothing');
    expect(() => newUnique({ ...DATA, uniques: [{ unique: 'Plain', base: 'Regalia', explicits: [{ id: 'Gone' }] }] }, 'Plain')).toThrow(
      'Plain names a mod the data does not have: Gone',
    );
  });

  it('throws for a definition with ranges for another count of rolls than the mod has, as uniqueModProblems does', () => {
    const item: ItemInstance = { base: 'Regalia', rarity: 'unique', unique: 'Plain', sockets: [], explicits: [{ id: 'Resist', values: [12] }] };

    for (const [id, rolls, message] of [
      ['Resist', [[10, 20], [1, 2]], 'Plain has 2 ranges for the 1 rolls of Resist'],
      ['Two', [[1, 2]], 'Plain has 1 ranges for the 2 rolls of Two'],
    ] as const) {
      const data = { ...DATA, uniques: [{ unique: 'Plain', base: 'Regalia', explicits: [{ id, rolls }] }] };

      expect(() => newUnique(data, 'Plain')).toThrow(message);
      expect(() => uniqueModProblems(data, item)).toThrow(message);
      expect(checkUniqueDefinitions(data)).toMatchObject([{ unique: 'Plain', problem: 'roll-count' }]);
    }
  });

  it("keeps a unique's sockets to its definition's, its corruption counted, its base's without one", () => {
    expect(socketLimit(DATA, newUnique(DATA, 'Splendour'))).toBe(4);
    expect(socketLimit({ ...DATA, items: { ...DATA.items, Regalia: base(2, { socketCap: 4 }) } }, { ...newUnique(DATA, 'Splendour'), corrupted: true })).toBe(5);
    expect(socketLimit(DATA, { base: 'Regalia', rarity: 'unique', unique: 'Nothing', sockets: [] })).toBe(2);
  });
});

describe('checkUniqueDefinitions', () => {
  it('finds no problem in definitions that fit the data', () => {
    expect(checkUniqueDefinitions(DATA)).toEqual([]);
    expect(checkUniqueDefinitions({ items: DATA.items, augments: DATA.augments })).toEqual([]);
  });

  it('reports every problem, throwing none', () => {
    const bad: UniqueDefinition[] = [
      { unique: 'Regalia', base: 'Nowhere', explicits: [] },
      { unique: 'Plain', base: 'Regalia', explicits: [] },
      { unique: 'Plain', base: 'Regalia', explicits: [] },
      {
        unique: 'Splendour',
        base: 'Regalia',
        explicits: [
          { id: 'Gone', when: { defence: ['armour'] } },
          { id: 'Two', rolls: [[1, 2]] },
          { id: 'Resist', text: 'both' },
          {},
          { text: 'only text', when: { slot: ['helmet'] } },
          { id: 'Armour', when: { defence: ['evasion', 'armour'] } },
        ],
        choices: [
          { id: 'defence', label: 'Defence', options: [{ id: 'armour', label: 'Armour', base: 'Elsewhere', variant: 2 }, { id: 'shield', label: 'Shield', variant: -1 }] },
          { id: 'empty', label: 'Empty', options: [] },
        ],
      },
    ];

    expect(checkUniqueDefinitions(DATA, bad).map(({ unique, problem, detail }) => [unique, problem, detail])).toEqual([
      ['Regalia', 'unknown-unique', 'Regalia'],
      ['Regalia', 'unknown-base', 'Nowhere'],
      ['Plain', 'duplicate', 'Plain'],
      ['Splendour', 'no-options', 'empty'],
      ['Splendour', 'unknown-base', 'Elsewhere'],
      ['Splendour', 'unknown-variant', 'armour: 2'],
      ['Splendour', 'unknown-variant', 'shield: -1'],
      ['Splendour', 'unknown-mod', 'Gone'],
      ['Splendour', 'roll-count', 'Two: 1 for 2'],
      ['Splendour', 'empty-line', '{"id":"Resist","text":"both"}'],
      ['Splendour', 'empty-line', '{}'],
      ['Splendour', 'unknown-choice', 'slot: helmet'],
      ['Splendour', 'unknown-choice', 'defence: evasion'],
    ]);
    // A unique the data does not have at all.
    expect(checkUniqueDefinitions(DATA, [{ unique: 'Nothing', base: 'Regalia', explicits: [], choices: [{ id: 'c', label: 'C', options: [{ id: 'o', label: 'O', variant: 0 }] }] }])).toEqual([
      { unique: 'Nothing', problem: 'unknown-unique', detail: 'Nothing' },
      { unique: 'Nothing', problem: 'unknown-variant', detail: 'o: 0' },
    ]);
  });

  it("checks a skill line's gem against gem-extractor's data, where given", () => {
    const skills: UniqueDefinition[] = [
      {
        unique: 'Splendour',
        base: 'Regalia',
        implicits: [{ skill: 'SkillGemManaDrain' }, { skill: 'SkillGemNone', when: { slot: ['helmet'] } }, { skill: 'SkillGemManaDrain', text: 'both' }],
        explicits: [],
      },
    ];

    expect(checkUniqueDefinitions({ ...DATA, gems: { SkillGemManaDrain: {} } }, skills).map(({ problem, detail }) => [problem, detail])).toEqual([
      ['unknown-skill', 'SkillGemNone'],
      ['unknown-choice', 'slot: helmet'],
      ['empty-line', '{"skill":"SkillGemManaDrain","text":"both"}'],
    ]);
    // Without gems, any key passes.
    expect(checkUniqueDefinitions(DATA, skills).map(({ problem }) => problem)).toEqual(['unknown-choice', 'empty-line']);
  });
});

describe('uniqueModProblems', () => {
  const made = newUnique(DATA, 'Splendour');

  it('finds none in a unique made from its definition', () => {
    expect(uniqueModProblems(DATA, made)).toEqual([]);
    expect(uniqueModProblems(DATA, newUnique(DATA, 'Plain'))).toEqual([]);
  });

  it('reports a mod not in the definition at its options, a value out of range, a mod it lacks', () => {
    const changed: ItemInstance = {
      ...made,
      implicits: [],
      explicits: [
        { id: 'Shield', values: [120] },
        { id: 'Resist', values: [12] },
        { id: 'Armour', values: [] },
      ],
    };

    expect(uniqueModProblems(DATA, changed)).toEqual([
      { mod: 'Implicit', problem: 'missing' },
      { mod: 'Shield', problem: 'not-in-definition' },
      { mod: 'Resist', problem: 'out-of-range', roll: 0 },
    ]);
    // Picked otherwise: the shield's mod fits, the armour's is not there.
    expect(uniqueModProblems(DATA, { ...changed, picks: { defence: 'shield' }, implicits: made.implicits!, explicits: [{ id: 'Shield', values: [151] }] })).toEqual([
      { mod: 'Shield', problem: 'out-of-range', roll: 0 },
      { mod: 'Resist', problem: 'missing' },
    ]);
  });

  it("picks a unique without picks as newUnique does, and reports picks the definition does not offer", () => {
    const unpicked = { ...made };

    delete unpicked.picks;

    expect(uniqueModProblems(DATA, unpicked)).toEqual([]);
    expect(uniqueModProblems(DATA, { ...made, picks: { defence: 'evasion' } })).toEqual([
      { mod: null, problem: 'unknown-pick', detail: "Splendour's choice defence has no option evasion" },
    ]);
  });

  it('says a unique has no definition, and an item that names none', () => {
    expect(uniqueModProblems(DATA, { base: 'Regalia', rarity: 'rare', sockets: [] })).toEqual([{ mod: null, problem: 'no-definition' }]);
    expect(uniqueModProblems(DATA, { base: 'Regalia', rarity: 'unique', unique: 'Nothing', sockets: [] })).toEqual([{ mod: null, problem: 'no-definition' }]);
    // A unique without picks: its definition's lines that name no choice.
    expect(uniqueModProblems(DATA, { base: 'Regalia', rarity: 'unique', unique: 'Plain', sockets: [], explicits: [{ id: 'Resist', values: [12] }] })).toEqual([
      { mod: 'Resist', problem: 'not-in-definition' },
    ]);
  });
});
