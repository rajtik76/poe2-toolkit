import { describe, expect, it } from 'vitest';

import { affixLimits, augmentEffect, augmentStats, qualityLimit, raisedStats, socketLimit, withQuality } from '../src/index.js';
import type { CoreBase, CoreMod, ItemInstance, LimitData } from '../src/index.js';

const base = (extra: Partial<CoreBase>): CoreBase => ({ itemClass: 'Body Armour', classFlags: ['ARMOUR'], maxSockets: 2, maxQuality: 20, ...extra });
const roll = (stat: string, min: number, max = min): CoreMod => ({ rolls: [{ stat, min, max }] });

const DATA: LimitData = {
  items: {
    'Vaal Cuirass': base({ socketCap: 4, qualityCap: 30, width: 2, height: 3 }),
    // A base two cells big: never more sockets than that.
    'Stub Helm': base({ maxSockets: 1, socketCap: 3, qualityCap: 30, width: 1, height: 2 }),
    'Iron Ring': base({ itemClass: 'Ring', maxSockets: 0, socketCap: 0, maxQuality: 0, qualityCap: 0, width: 1, height: 1 }),
    'Life Flask': base({ itemClass: 'LifeFlask', classFlags: ['FLASK'], maxSockets: 0, socketCap: 0, maxQuality: 20, qualityCap: 23, width: 1, height: 2 }),
    // A ring the Catalysts give quality, the Vaal Catalysing Infuser 30.
    'Gold Ring': base({ itemClass: 'Ring', classFlags: ['JEWELLERY'], maxSockets: 0, socketCap: 0, maxQuality: 20, qualityCap: 30, width: 1, height: 1 }),
    // A base its implicit gives its sockets, the roll's own count.
    'Forgehammer': base({ maxSockets: 2, socketCap: 4, width: 2, height: 4, implicits: ['HasThree'] }),
    // Data written before the caps: the base's own limits alone.
    'Old Base': base({ classFlags: null, maxSockets: 1 }),
    Ruby: base({ itemClass: 'Jewel', classFlags: null, maxSockets: 0, maxQuality: 0, width: 1, height: 1 }),
    'Unique Base': base({ maxSockets: null, maxQuality: null }),
  },
  mods: {
    HasThree: roll('local_has_X_sockets', 3),
    NoSockets: roll('local_has_no_sockets', 1),
    MoreSockets: roll('local_item_max_sockets_+', 1),
    QualityIs: roll('local_maximum_quality_is_%', 40),
    MoreQuality: roll('local_maximum_quality_+', 20, 25),
    Life: { rolls: [{ stat: 'base_maximum_life', min: 10, max: 20 }, { stat: 'local_maximum_quality_+', min: 5, max: 5 }] },
    // A Dusk Amulet's: one prefix more, one suffix fewer.
    MorePrefixes: { rolls: [{ stat: 'local_maximum_prefixes_allowed_+', min: 1, max: 1 }, { stat: 'local_maximum_suffixes_allowed_+', min: -1, max: -1 }] },
    // A Liquid Emotion's, on a jewel.
    OneMorePrefix: roll('local_maximum_prefixes_allowed_+', 1),
    FewerSuffixes: roll('local_maximum_suffixes_allowed_+', -2),
  },
};

const item = (name: string, extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: name, rarity: 'rare', sockets: [], ...extra });

describe('augmentStats', () => {
  const augments = {
    Core: { slotClasses: { All: [] }, slotFlags: { All: null }, effectStat: 'local_soul_core_effect_+%', effectStats: [{ slot: 'All', stats: [{ stat: 'gold', value: 10 }, { stat: 'regen', value: -20 }] }] },
    Idol: { slotClasses: { All: [] }, slotFlags: { All: null }, effectStats: [{ slot: 'All', stats: [{ stat: 'gold', value: 5 }] }] },
  };
  const data = { items: DATA.items, augments, mods: { Cores: roll('local_soul_core_effect_+%', 10, 20), Every: roll('local_socketed_items_effect_+%', 60) } };
  const stats = (name: string, ...explicits: { id: string; values: number[] }[]) => augmentStats(data, item('Vaal Cuirass', { sockets: [name, null], explicits })).map(({ value }) => value);

  it("raises each augment alone by the item's mods for its kind and for every kind, the fraction dropped", () => {
    expect(stats('Core')).toEqual([10, -20]);
    // 11.6 and -23.2: six of these are 66 in the game, not 69.
    expect(stats('Core', { id: 'Cores', values: [16] })).toEqual([11, -23]);
    expect(stats('Core', { id: 'Every', values: [60] })).toEqual([16, -32]);
    expect(stats('Core', { id: 'Cores', values: [10] }, { id: 'Every', values: [60] })).toEqual([17, -34]);
    // An idol has no stat of its kind.
    expect(stats('Idol', { id: 'Cores', values: [16] })).toEqual([5]);
    expect([augmentEffect([], augments.Core), raisedStats([{ stat: 'a', value: 7 }], 0)]).toEqual([0, [{ stat: 'a', value: 7 }]]);
    // A base the data lacks takes none.
    expect(augmentStats(data, item('Nowhere', { sockets: ['Core'] }))).toEqual([]);
  });
});

describe('socketLimit', () => {
  it("is the base's, one more for an Exceptional base and one more corrupted, on a base that takes sockets past its limit", () => {
    expect(socketLimit(DATA, item('Vaal Cuirass'))).toBe(2);
    expect(socketLimit(DATA, item('Vaal Cuirass', { exceptional: true }))).toBe(3);
    expect(socketLimit(DATA, item('Vaal Cuirass', { exceptional: true, corrupted: true }))).toBe(4);
    // Jewellery takes none past its limit, corrupted or not.
    expect(socketLimit(DATA, item('Iron Ring', { corrupted: true, exceptional: true }))).toBe(0);
    expect(socketLimit(DATA, item('Old Base', { corrupted: true }))).toBe(1);
  });

  it('adds what its mods add, sets what they set, and never goes past the cells', () => {
    expect(socketLimit(DATA, item('Vaal Cuirass', { corrupted: true, exceptional: true, explicits: [{ id: 'MoreSockets', values: [1] }] }))).toBe(5);
    expect(socketLimit(DATA, item('Stub Helm', { corrupted: true, exceptional: true }))).toBe(2);
    // The base's implicit at its roll, listed or not.
    expect(socketLimit(DATA, item('Forgehammer'))).toBe(3);
    expect(socketLimit(DATA, item('Forgehammer', { implicits: [{ id: 'HasThree', values: [3] }], corrupted: true }))).toBe(4);
    expect(socketLimit(DATA, item('Vaal Cuirass', { explicits: [{ id: 'NoSockets', values: [1] }] }))).toBe(0);
    // A mod the data lacks, or no mods at all: the base's.
    expect(socketLimit(DATA, item('Vaal Cuirass', { explicits: [{ id: 'Nowhere', values: [1] }] }))).toBe(2);
    expect(socketLimit({ items: DATA.items }, item('Forgehammer'))).toBe(2);
  });

  it('is none for a base the data lacks, or one with no limit', () => {
    expect(socketLimit(DATA, item('Nowhere'))).toBe(0);
    expect(socketLimit(DATA, item('constructor'))).toBe(0);
    expect(socketLimit(DATA, item('Unique Base'))).toBe(0);
  });
});

describe('affixLimits', () => {
  it("is the rarity's, plus what the item's mods allow, the base's implicits at their roll", () => {
    expect(affixLimits(DATA, item('Vaal Cuirass'), 'rare')).toEqual({ prefixes: 3, suffixes: 3 });
    expect(affixLimits(DATA, item('Vaal Cuirass'), 'magic')).toEqual({ prefixes: 1, suffixes: 1 });
    const dusk = { items: { ...DATA.items, 'Dusk Amulet': base({ implicits: ['MorePrefixes'] }) }, mods: DATA.mods! };

    expect(affixLimits(dusk, item('Dusk Amulet'), 'rare')).toEqual({ prefixes: 4, suffixes: 2 });
    expect(affixLimits(dusk, item('Dusk Amulet'), 'magic')).toEqual({ prefixes: 2, suffixes: 0 });
    // Never below none.
    expect(affixLimits(DATA, item('Vaal Cuirass', { explicits: [{ id: 'FewerSuffixes', values: [-2] }] }), 'magic')).toEqual({ prefixes: 1, suffixes: 0 });
  });

  it('is 2 + 2 on a rare jewel with what its mods allow, one more of either kind once corrupted', () => {
    const more = [{ id: 'OneMorePrefix', values: [1] }];

    expect(affixLimits(DATA, item('Ruby'), 'rare')).toEqual({ prefixes: 2, suffixes: 2 });
    expect(affixLimits(DATA, item('Ruby', { explicits: more }), 'rare')).toEqual({ prefixes: 3, suffixes: 2 });
    expect(affixLimits(DATA, item('Ruby', { corrupted: true }), 'rare')).toEqual({ prefixes: 3, suffixes: 3, total: 5 });
    expect(affixLimits(DATA, item('Ruby', { corrupted: true, explicits: more }), 'rare')).toEqual({ prefixes: 4, suffixes: 3, total: 6 });
    expect(affixLimits(DATA, item('Ruby', { corrupted: true }), 'magic')).toEqual({ prefixes: 1, suffixes: 1 });
    // Corruption adds no affix to other gear.
    expect(affixLimits(DATA, item('Vaal Cuirass', { corrupted: true }), 'rare')).toEqual({ prefixes: 3, suffixes: 3 });
  });

  it('is none on a normal item, and the rarity\'s for a base the data lacks', () => {
    const dusk = { items: { 'Dusk Amulet': base({ implicits: ['MorePrefixes'] }) }, mods: DATA.mods! };

    expect(affixLimits(dusk, item('Dusk Amulet'), 'normal')).toEqual({ prefixes: 0, suffixes: 0 });
    expect(affixLimits(DATA, item('Nowhere'), 'rare')).toEqual({ prefixes: 3, suffixes: 3 });
  });
});

describe('qualityLimit', () => {
  it("is a weapon's, an armour's or a ring's cap, a flask's once corrupted, else the base's", () => {
    expect(qualityLimit(DATA, item('Vaal Cuirass'))).toBe(30);
    expect(qualityLimit(DATA, item('Gold Ring'))).toBe(30);
    expect(qualityLimit(DATA, item('Old Base'))).toBe(20);
    expect(qualityLimit(DATA, item('Life Flask'))).toBe(20);
    expect(qualityLimit(DATA, item('Life Flask', { corrupted: true }))).toBe(23);
    expect(qualityLimit(DATA, item('Old Base', { corrupted: true }))).toBe(20);
    expect(qualityLimit(DATA, item('Unique Base', { corrupted: true }))).toBe(0);
    expect(qualityLimit(DATA, item('Unique Base'))).toBe(0);
  });

  it('adds what its mods add, at their roll, and takes what one sets', () => {
    expect(qualityLimit(DATA, item('Iron Ring', { explicits: [{ id: 'MoreQuality', values: [22] }] }))).toBe(22);
    // No value given: the top of the roll; a mod's later stat counts too.
    expect(qualityLimit(DATA, item('Iron Ring', { explicits: [{ id: 'MoreQuality', values: [] }, { id: 'Life', values: [15] }] }))).toBe(30);
    expect(qualityLimit(DATA, item('Iron Ring', { implicits: [{ id: 'QualityIs', values: [40] }], explicits: [{ id: 'MoreQuality', values: [20] }] }))).toBe(40);
  });

  it('is none for a base the data lacks', () => {
    expect(qualityLimit(DATA, item('Nowhere'))).toBe(0);
  });

  it('keeps withQuality to it', () => {
    expect(withQuality(DATA, item('Life Flask', { corrupted: true }), 99).quality).toBe(23);
    expect(withQuality(DATA, item('Life Flask'), 99).quality).toBe(20);
  });
});
