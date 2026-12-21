/** A base's rows of one name (item-extractor's `baseVariants`): an item read as the row it names, by a base and by a unique. */

import { describe, expect, it } from 'vitest';

import { assembleItem, checkUniqueDefinitions, ItemPartsError, itemBase, newUnique, socketLimit, uniqueBaseVariant } from '../src/index';
import type { AssembleData, AssembleMod, CoreBase, CoreBaseVariant, ItemParts, ItemProblem, UniqueDefinition } from '../src/index';

const ring = (implicits: string[], extra: Partial<CoreBase> = {}): CoreBase => ({
  itemClass: 'Ring',
  classFlags: ['JEWELLERY'],
  maxSockets: 0,
  maxQuality: 0,
  socketCap: 0,
  modDomain: 'Item',
  tags: ['default', 'ring'],
  rarities: ['normal', 'magic', 'rare', 'unique'],
  implicits,
  ...extra,
});

const row = (id: string, implicits: string[], extra: Partial<CoreBaseVariant> = {}): CoreBaseVariant => ({ ...ring(implicits), id, ...extra });

const implicit = (stat: string): AssembleMod => ({
  domain: 'Item',
  generationType: 'Implicit',
  group: stat,
  level: 1,
  tier: null,
  spawnWeights: [],
  families: [stat],
  rolls: [{ stat, min: 10, max: 20 }],
});

/** Two-Stone Ring: its first row the base itself, a second of other resistances, a third only a unique is on. */
const TWO_STONE: CoreBase = {
  ...ring(['FireCold']),
  baseVariants: [row('Ring13a', ['FireCold']), row('Ring13b', ['FireLightning'], { maxSockets: 1, socketCap: 1 }), row('RingUnique1', ['Chaos'], { uniqueOnly: true }), row('Ring13c', [], { maxSockets: null })],
};

const PALM: UniqueDefinition = {
  unique: 'Palm',
  base: 'Two-Stone Ring',
  baseVariant: 'RingUnique1',
  explicits: [],
  choices: [
    {
      id: 'kind',
      label: 'Kind',
      options: [
        { id: 'own', label: 'Its own' },
        { id: 'lightning', label: 'Lightning', baseVariant: 'Ring13b' },
        // Another base: none of the ring's rows.
        { id: 'plain', label: 'Plain', base: 'Iron Ring' },
      ],
    },
  ],
};

const DATA: AssembleData = {
  items: {
    'Two-Stone Ring': TWO_STONE,
    'Iron Ring': ring([]),
    Palm: { itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
  },
  augments: {},
  mods: { FireCold: implicit('fire_cold'), FireLightning: implicit('fire_lightning'), Chaos: implicit('chaos') },
  uniques: [PALM],
};

function thrown(parts: ItemParts): ItemProblem[] {
  try {
    assembleItem(DATA, parts);
  } catch (error) {
    return (error as ItemPartsError).problems as ItemProblem[];
  }

  throw new Error('nothing thrown');
}

describe('itemBase', () => {
  it("reads an item as its base, or as the row of the base's name it names; none for a row or a base there is not", () => {
    expect(itemBase(DATA, { base: 'Two-Stone Ring' })).toBe(TWO_STONE);
    expect(itemBase(DATA, { base: 'Two-Stone Ring', baseVariant: 'Ring13b' })).toBe(TWO_STONE.baseVariants![1]);
    expect(itemBase(DATA, { base: 'Two-Stone Ring', baseVariant: 'Ring99' })).toBeUndefined();
    expect(itemBase(DATA, { base: 'Iron Ring', baseVariant: 'Ring13b' })).toBeUndefined();
    expect(itemBase(DATA, { base: 'Nothing' })).toBeUndefined();
  });

  it("gives an item its row's sockets", () => {
    expect(socketLimit(DATA, { base: 'Two-Stone Ring', rarity: 'rare', sockets: [] })).toBe(0);
    expect(socketLimit(DATA, { base: 'Two-Stone Ring', baseVariant: 'Ring13b', rarity: 'rare', sockets: [] })).toBe(1);
  });
});

describe("a unique's row of its base", () => {
  it("is the last option's that names a row or a base, else the definition's", () => {
    expect(uniqueBaseVariant(PALM)).toBe('RingUnique1');
    expect(uniqueBaseVariant(PALM, { kind: 'lightning' })).toBe('Ring13b');
    expect(uniqueBaseVariant(PALM, { kind: 'plain' })).toBeUndefined();
    expect(uniqueBaseVariant({ unique: 'Palm', base: 'Two-Stone Ring', explicits: [] })).toBeUndefined();
    // One option moves it to another base, another names a row of the definition's: no row of the base it ends on.
    const moved: UniqueDefinition = {
      unique: 'Palm',
      base: 'Two-Stone Ring',
      explicits: [],
      choices: [
        { id: 'base', label: 'Base', options: [{ id: 'iron', label: 'Iron', base: 'Iron Ring' }] },
        { id: 'row', label: 'Row', options: [{ id: 'lightning', label: 'Lightning', baseVariant: 'Ring13b' }] },
      ],
    };

    expect(uniqueBaseVariant(moved)).toBeUndefined();
    expect(assembleItem({ ...DATA, uniques: [moved] }, { unique: 'Palm' })).toMatchObject({ base: 'Iron Ring' });
    expect(assembleItem({ ...DATA, uniques: [moved] }, { unique: 'Palm' })).not.toHaveProperty('baseVariant');
  });

  it('is the row newUnique puts it on', () => {
    expect(newUnique(DATA, 'Palm')).toMatchObject({ base: 'Two-Stone Ring', baseVariant: 'RingUnique1' });
    expect(newUnique(DATA, 'Palm', { kind: 'plain' })).not.toHaveProperty('baseVariant');
  });

  it('is checked against the base it goes with', () => {
    expect(checkUniqueDefinitions(DATA)).toEqual([]);
    expect(
      checkUniqueDefinitions(DATA, [
        {
          ...PALM,
          baseVariant: 'Ring99',
          choices: [{ id: 'kind', label: 'Kind', options: [{ id: 'plain', label: 'Plain', base: 'Iron Ring', baseVariant: 'Ring13b' }] }],
        },
      ]),
    ).toEqual([
      { unique: 'Palm', problem: 'unknown-base-variant', detail: 'Two-Stone Ring: Ring99' },
      { unique: 'Palm', problem: 'unknown-base-variant', detail: 'Iron Ring: Ring13b' },
    ]);
  });
});

describe('assembleItem: a row of a base', () => {
  it("reads the item as the row given, its implicits the row's", () => {
    expect(assembleItem(DATA, { base: 'Two-Stone Ring', baseVariant: 'Ring13b', implicits: [{ id: 'FireLightning', values: [15] }] })).toEqual({
      base: 'Two-Stone Ring',
      baseVariant: 'Ring13b',
      rarity: 'normal',
      sockets: [null],
      implicits: [{ id: 'FireLightning', values: [15] }],
    });
    // A row without a socket count has none.
    expect(assembleItem(DATA, { base: 'Two-Stone Ring', baseVariant: 'Ring13c' }).sockets).toEqual([]);
    expect(thrown({ base: 'Two-Stone Ring', baseVariant: 'Ring13b', implicits: [{ id: 'FireCold', values: [15] }] })).toEqual([
      { part: 'implicit', index: 0, id: 'FireCold', problem: 'not-implicit' },
    ]);
  });

  it('throws for a row the base does not have, and one only a unique is on', () => {
    expect(thrown({ base: 'Two-Stone Ring', baseVariant: 'Ring99' })).toEqual([{ part: 'baseVariant', id: 'Ring99', problem: 'unknown' }]);
    expect(thrown({ base: 'Two-Stone Ring', baseVariant: 'RingUnique1' })).toEqual([{ part: 'baseVariant', id: 'RingUnique1', problem: 'not-on-base' }]);
  });

  it("puts a unique on its definition's row, and throws for another given", () => {
    expect(assembleItem(DATA, { unique: 'Palm' })).toMatchObject({ base: 'Two-Stone Ring', baseVariant: 'RingUnique1' });
    expect(assembleItem(DATA, { unique: 'Palm', baseVariant: 'RingUnique1' })).toMatchObject({ baseVariant: 'RingUnique1' });
    expect(thrown({ unique: 'Palm', baseVariant: 'Ring13a' })).toEqual([{ part: 'baseVariant', id: 'Ring13a', problem: 'unique-base' }]);
    expect(() => assembleItem(DATA, { unique: 'Palm', baseVariant: 'Ring13a' })).toThrow(ItemPartsError);
  });
});
