import { describe, expect, it } from 'vitest';

import { itemStats, modIncrease, modRaises, raisedValue, statTotals } from '../src/index.js';
import type { CoreAugment, CoreBase, CoreMod, ItemInstance, ItemStatsData, UniqueDefinition } from '../src/index.js';

const base = (extra: Partial<CoreBase> = {}): CoreBase => ({ itemClass: 'Ring', classFlags: ['JEWELLERY'], maxSockets: 1, maxQuality: 20, ...extra });
const augment = (value: number, extra: Partial<CoreAugment> = {}): CoreAugment => ({
  slotClasses: { All: [], Boots: ['Boots'] },
  slotFlags: { All: null, Boots: null },
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
  effectStat: 'local_rune_effect_+%',
  effectStats: [
    { slot: 'All', stats: [{ stat: 'additional_strength', value }] },
    { slot: 'Boots', stats: [{ stat: 'speed', value: 99 }] },
  ],
  ...extra,
});

const mod = (stat: string, min: number, max: number, extra: Partial<CoreMod> = {}): CoreMod => ({ rolls: [{ stat, min, max }], tagIds: ['attribute'], generationType: 'Suffix', ...extra });

const DATA: ItemStatsData = {
  items: {
    Ring: base({ implicits: ['Implicit'], baseVariants: [{ ...base({ implicits: ['Fixed'] }), id: 'Row2' }] }),
    Ruby: base({ itemClass: 'Jewel', classFlags: null }),
    'The Ring': base({ rarity: 'unique', maxSockets: null, maxQuality: null }),
  },
  mods: {
    Implicit: mod('additional_strength', 5, 8),
    Fixed: mod('fire', 7, 7),
    Strength: mod('additional_strength', 9, 12),
    Mana: mod('mana', 10, 20, { tagIds: ['mana'], generationType: 'Prefix' }),
    Magnitudes: { rolls: [{ stat: 'magnitudes', min: 20, max: 30, raises: { tags: ['attribute'], implicits: false, explicits: true } }], tagIds: [] },
    Prefixes: { rolls: [{ stat: 'prefixes', min: 10, max: 10, raises: { tags: [], implicits: false, explicits: true, generationType: 'Prefix' } }], tagIds: [] },
    Unscaled: { rolls: [{ stat: 'flag', min: 1, max: 1, scalable: false }], tagIds: ['attribute'] },
    Untagged: { rolls: [{ stat: 'plain', min: 1, max: 9 }] },
    Runes: mod('local_rune_effect_+%', 50, 50, { tagIds: [] }),
    Notable: { rolls: [{ stat: 'granted', min: 0, max: 0, passive: true }] },
    Radius: mod('additional_strength', 1, 3, { radiusPassives: 'small' }),
  },
  augments: { Rune: augment(5), Plain: augment(0, { effectStats: undefined! }) },
  qualityTypes: { Attributes: { tags: ['attribute'], implicits: true, explicits: true } },
};

const item = (extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: 'Ring', rarity: 'rare', sockets: [], ...extra });
const totals = (extra: Partial<ItemInstance>, data = DATA) => statTotals(itemStats(data, item(extra)));

describe('itemStats', () => {
  it('gives each value of the mods with the mod it comes from, and sums them by stat', () => {
    const stats = itemStats(DATA, item({ implicits: [{ id: 'Implicit', values: [6] }], explicits: [{ id: 'Mana', values: [15] }, { id: 'Strength', values: [10] }], enchants: [{ id: 'Strength', values: [9] }] }));

    expect(stats).toEqual([
      { stat: 'additional_strength', value: 6, source: { kind: 'implicit', id: 'Implicit', index: 0 } },
      { stat: 'mana', value: 15, source: { kind: 'explicit', id: 'Mana', index: 0 } },
      { stat: 'additional_strength', value: 10, source: { kind: 'explicit', id: 'Strength', index: 1 } },
      { stat: 'additional_strength', value: 9, source: { kind: 'enchant', id: 'Strength', index: 0 } },
    ]);
    expect(statTotals(stats)).toEqual({ additional_strength: 25, mana: 15 });
  });

  it("gives a fixed implicit of the base the item does not list, and leaves out a range it gives no value for", () => {
    expect(itemStats(DATA, item({ baseVariant: 'Row2' }))).toEqual([{ stat: 'fire', value: 7, source: { kind: 'implicit', id: 'Fixed', index: null } }]);
    expect(itemStats(DATA, item())).toEqual([]);
  });

  it("raises the values by the kind of quality and by the item's mods, added up, but no enchantment", () => {
    const quality = { quality: 20, qualityType: 'Attributes' };

    expect(totals({ ...quality, implicits: [{ id: 'Implicit', values: [8] }], explicits: [{ id: 'Mana', values: [15] }] })).toEqual({ additional_strength: 9, mana: 15 });
    // 12 by 20% + 30% is 18; one after the other it would be 18.72, and 10 by the same 15.
    expect(totals({ ...quality, explicits: [{ id: 'Strength', values: [12] }, { id: 'Magnitudes', values: [30] }] })).toEqual({ additional_strength: 18, magnitudes: 30 });
    expect(totals({ ...quality, enchants: [{ id: 'Strength', values: [10] }], explicits: [{ id: 'Unscaled', values: [1] }] })).toEqual({ additional_strength: 10, flag: 1 });
    expect(totals({ explicits: [{ id: 'Prefixes', values: [10] }, { id: 'Mana', values: [20] }, { id: 'Strength', values: [10] }] })).toEqual({ prefixes: 10, mana: 22, additional_strength: 10 });
    // A kind of quality without any quality raises nothing.
    expect(totals({ qualityType: 'Attributes', explicits: [{ id: 'Strength', values: [10] }] })).toEqual({ additional_strength: 10 });
  });

  it('gives what the augments do on this item, raised by its mods, each with its socket', () => {
    expect(itemStats(DATA, item({ sockets: [null, 'Rune', 'Plain'] }))).toEqual([{ stat: 'additional_strength', value: 5, source: { kind: 'augment', name: 'Rune', socket: 1 } }]);
    expect(totals({ sockets: ['Rune', 'Rune'], explicits: [{ id: 'Runes', values: [50] }] })).toEqual({ 'local_rune_effect_+%': 50, additional_strength: 14 });
  });

  it('gives what the jewels in its jewel sockets do, each with what of the jewel gives it', () => {
    const ruby: ItemInstance = { base: 'Ruby', rarity: 'rare', sockets: [], explicits: [{ id: 'Mana', values: [12] }, { id: 'Radius', values: [2] }] };

    expect(itemStats(DATA, item({ jewels: [null, ruby] }))).toEqual([
      { stat: 'mana', value: 12, source: { kind: 'jewel', socket: 1, source: { kind: 'explicit', id: 'Mana', index: 0 } } },
      { stat: 'additional_strength', value: 2, source: { kind: 'jewel', socket: 1, source: { kind: 'explicit', id: 'Radius', index: 1 } }, radiusPassives: 'small' },
    ]);
  });

  it("marks what a jewel gives to the passives in its radius, and sums none of it", () => {
    const stats = itemStats(DATA, { base: 'Ruby', rarity: 'rare', sockets: [], explicits: [{ id: 'Radius', values: [2] }, { id: 'Strength', values: [9] }] });

    expect(stats.map(({ value, radiusPassives }) => [value, radiusPassives])).toEqual([[2, 'small'], [9, undefined]]);
    expect(statTotals(stats)).toEqual({ additional_strength: 9 });
  });

  it("leaves out a passive's skill id", () => {
    expect(itemStats(DATA, item({ enchants: [{ id: 'Notable', values: [7344] }] }))).toEqual([]);
  });

  it("reads a unique with a definition by its own implicits, without one by its base's", () => {
    const unique = { base: 'Ring', baseVariant: 'Row2', unique: 'The Ring', rarity: 'unique' as const };

    expect(totals(unique)).toEqual({ fire: 7 });
    expect(totals(unique, { ...DATA, uniques: [{ unique: 'The Ring', base: 'Ring', explicits: [] }] })).toEqual({});
  });

  it("gives the fixed implicits of a unique's definition the item does not list, at its picks and its own ranges", () => {
    const definition: UniqueDefinition = {
      unique: 'The Ring',
      base: 'Ring',
      choices: [{ id: 'kind', label: 'Kind', options: [{ id: 'fire', label: 'Fire' }, { id: 'mana', label: 'Mana' }] }],
      implicits: [{ id: 'Fixed', when: { kind: ['fire'] } }, { id: 'Mana', rolls: [[15, 15]], when: { kind: ['mana'] } }, { id: 'Strength' }, { text: 'A line' }],
      explicits: [],
    };
    const of = (extra: Partial<ItemInstance>, uniques = [definition]) => itemStats({ ...DATA, uniques }, item({ unique: 'The Ring', rarity: 'unique', ...extra }));

    expect(of({})).toEqual([{ stat: 'fire', value: 7, source: { kind: 'implicit', id: 'Fixed', index: null } }]);
    expect(of({ picks: { kind: 'mana' } })).toEqual([{ stat: 'mana', value: 15, source: { kind: 'implicit', id: 'Mana', index: null } }]);
    expect(of({ implicits: [{ id: 'Fixed', values: [7] }] })).toEqual([{ stat: 'fire', value: 7, source: { kind: 'implicit', id: 'Fixed', index: 0 } }]);
    // A range of its own is no value, though the mod has one.
    expect(of({}, [{ ...definition, implicits: [{ id: 'Fixed', rolls: [[5, 9]] }] }])).toEqual([]);
    expect(() => of({}, [{ ...definition, implicits: [{ id: 'Fixed', rolls: [] }] }])).toThrow('mod "Fixed" has 1 rolls, given 0 ranges');
  });

  it('throws for what the data lacks, in place of a sum without it', () => {
    const stats = (extra: Partial<ItemInstance>) => () => itemStats(DATA, item(extra));

    expect(stats({ base: 'Nowhere' })).toThrow('no base "Nowhere"');
    expect(stats({ baseVariant: 'Row9' })).toThrow('no base "Row9"');
    expect(stats({ explicits: [{ id: 'constructor', values: [] }] })).toThrow('no mod "constructor"');
    expect(stats({ explicits: [{ id: 'Strength', values: [1, 2] }] })).toThrow('mod "Strength" has 1 rolls, given 2 values');
    expect(stats({ sockets: ['Nothing'] })).toThrow('no augment "Nothing"');
    expect(stats({ qualityType: 'Luck' })).toThrow('no quality type "Luck"');
    expect(stats({ quality: 20, qualityType: 'Attributes', explicits: [{ id: 'Untagged', values: [5] }] })).toThrow('mod "Untagged" has no tagIds');
  });
});

describe('what raises a mod', () => {
  it('adds up the percents of all that name it, and rounds towards zero', () => {
    const active = modRaises([{ mod: DATA.mods['Magnitudes']!, values: [21] }, { mod: DATA.mods['Magnitudes']!, values: null }], { tags: ['attribute'], implicits: true, explicits: true, percent: 20 });

    expect(modIncrease(active, 'explicits', 'Strength', DATA.mods['Strength']!)).toBe(41);
    expect(modIncrease(active, 'implicits', 'Strength', DATA.mods['Strength']!)).toBe(20);
    expect(raisedValue({}, 36, 41)).toBe(50);
    expect(raisedValue({}, -20, 28)).toBe(-25);
    expect(raisedValue({ scalable: false }, 36, 41)).toBe(36);
  });
});
