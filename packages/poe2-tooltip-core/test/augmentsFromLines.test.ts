/** The augments in an item's sockets from its "(rune)" lines. */

import type { CoreAugment, CoreBase, ItemInstance } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { augmentsFromLines } from '../src/index';
import type { ItemInstanceData, TooltipAugment, TooltipItem } from '../src/index';
import { augment, item, mod } from './fixture';

const DESCRIPTIONS = {
  blocks: [
    { stats: ['fire_res'], lines: ['# "{0:+d}% to Fire Resistance"'], order: 1 },
    { stats: ['cold_res'], lines: ['# "{0:+d}% to Cold Resistance"'], order: 2 },
    { stats: ['two_rows'], lines: ['# "Gain {0} Foo\\nwhile Bar"'], order: 3 },
    { stats: ['life'], lines: ['# "{0:+d} to maximum Life"'], order: 4 },
  ],
  stats: { fire_res: 0, cold_res: 1, two_rows: 2, life: 3 },
};

const hatBase = (extra: Partial<TooltipItem & CoreBase> = {}): TooltipItem & CoreBase => ({
  ...item(),
  itemClass: 'Helmet',
  classFlags: ['ARMOUR'],
  maxSockets: 3,
  maxQuality: 20,
  ...extra,
});

/** An augment of helmets whose effects are these stats. */
const rune = (stats: Record<string, number>, extra: Partial<TooltipAugment & CoreAugment> = {}): TooltipAugment & CoreAugment => ({
  ...augment(),
  effectStats: [{ slot: 'Helmets', stats: Object.entries(stats).map(([stat, value]) => ({ stat, value })) }],
  slotClasses: { Helmets: ['Helmet'], Boots: ['Boots'] },
  slotFlags: { Helmets: null, Boots: null },
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
  ...extra,
});

/** An augment as rune-extractor wrote it before `effectStats`. */
function withoutStats(old: TooltipAugment & CoreAugment): TooltipAugment & CoreAugment {
  delete (old as Partial<typeof old>).effectStats;

  return old;
}

const DATA: ItemInstanceData = {
  items: { 'Iron Hat': hatBase(), 'Bare Hat': hatBase({ maxSockets: 0 }) },
  augments: {
    'Lesser Fire Rune': rune({ fire_res: 6 }),
    'Fire Rune': rune({ fire_res: 12 }),
    'Greater Fire Rune': rune({ fire_res: 18 }),
    'Cold Rune': rune({ cold_res: 12 }),
    // Too much on its own for every line below.
    'Perfect Fire Rune': rune({ fire_res: 60 }),
    // A line of a kind the lines below have not.
    'Life Rune': rune({ life: 20 }),
    'Foo Rune': rune({ two_rows: 5 }),
    // Boots only: it does not go in a helmet.
    'Boot Rune': rune({ fire_res: 6 }, { effectStats: [{ slot: 'Boots', stats: [{ stat: 'fire_res', value: 6 }] }] }),
    // One per item.
    'Ancient Fire Rune': rune({ fire_res: 24 }, { limit: { id: 'Ancient', shared: false, count: 1, label: '1' } }),
    // It goes in no corrupted item.
    'Touched Shard': rune({ life: 7 }, { canSocketInCorruptedSanctified: false }),
    // From a rune-extractor before effectStats, and a stat no description writes: never a candidate.
    'Old Rune': withoutStats(rune({})),
    'Odd Rune': rune({ unwritten: 1 }),
  },
  mods: {},
  descriptions: DESCRIPTIONS as unknown as NonNullable<ItemInstanceData['descriptions']>,
};

const hat = (sockets: number, extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: 'Iron Hat', rarity: 'rare', sockets: Array<null>(sockets).fill(null), ...extra });

describe('augmentsFromLines', () => {
  it('finds the one combination that makes the lines, in socket order, the other sockets empty', () => {
    expect(augmentsFromLines(DATA, hat(3), ['+12% to Fire Resistance (rune)', '+12% to Cold Resistance (rune)'])).toEqual([
      ['Cold Rune', 'Fire Rune', null],
      ['Cold Rune', 'Lesser Fire Rune', 'Lesser Fire Rune'],
    ]);
    // The marker is the copied text's: a line without it reads the same.
    expect(augmentsFromLines(DATA, hat(2), ['  +12% to Cold Resistance  ', '+12% to Fire Resistance'])).toEqual([['Cold Rune', 'Fire Rune']]);
  });

  it('gives every combination that sums to the lines, fewest augments first', () => {
    expect(augmentsFromLines(DATA, hat(3), ['+18% to Fire Resistance (rune)'])).toEqual([
      ['Greater Fire Rune', null, null],
      ['Fire Rune', 'Lesser Fire Rune', null],
      ['Lesser Fire Rune', 'Lesser Fire Rune', 'Lesser Fire Rune'],
    ]);
  });

  it("keeps each augment to where it goes: its slot, its limit; the item's own augments taken out first", () => {
    // Two Ancient Fire Runes would make it: its limit lets one in.
    const found = augmentsFromLines(DATA, hat(3, { sockets: ['Ancient Fire Rune', 'Ancient Fire Rune', null] }), ['+48% to Fire Resistance (rune)']);

    expect(found).toEqual([
      ['Ancient Fire Rune', 'Fire Rune', 'Fire Rune'],
      ['Ancient Fire Rune', 'Greater Fire Rune', 'Lesser Fire Rune'],
      ['Fire Rune', 'Greater Fire Rune', 'Greater Fire Rune'],
    ]);
    expect(found.flat()).not.toContain('Boot Rune');
  });

  it("reads lines the item's mods have raised", () => {
    const data = { ...DATA, mods: { Every: mod([['local_socketed_items_effect_+%', 60, 60]]) } };

    // 12 by 60% more, its fraction dropped, is 19; two are 38.
    expect(augmentsFromLines(data, hat(2, { explicits: [{ id: 'Every', values: [60] }] }), ['+38% to Fire Resistance (rune)'])).toEqual([
      // 24 alone is 38 too.
      ['Ancient Fire Rune', null],
      ['Fire Rune', 'Fire Rune'],
    ]);
  });

  it("raises them by the effect as the item's tooltip has it, another mod's raise in it, and leaves what the game never scales", () => {
    const mods = {
      Runes: mod([['local_socketed_items_effect_+%', 20, 20]]),
      Magnitudes: { ...mod([['explicit_magnitudes', 50, 50]]), rolls: [{ stat: 'explicit_magnitudes', min: 50, max: 50, raises: { tags: [], implicits: false, explicits: true } }] },
    };
    const fixed = rune({}, { effectStats: [{ slot: 'Helmets', stats: [{ stat: 'life', value: 40, scalable: false }] }] });
    const data = { ...DATA, augments: { 'Big Rune': rune({ fire_res: 40 }), 'Fixed Rune': fixed }, mods };
    const raised = hat(1, { explicits: [{ id: 'Runes', values: [20] }, { id: 'Magnitudes', values: [50] }] });

    // 20% raised by 50% is 30%: 40 is 52, not 48.
    expect(augmentsFromLines(data, raised, ['+52% to Fire Resistance (rune)'])).toEqual([['Big Rune']]);
    expect(augmentsFromLines(data, raised, ['+40 to maximum Life (rune)'])).toEqual([['Fixed Rune']]);
  });

  it('finds none for a base the data does not have', () => {
    expect(augmentsFromLines(DATA, { base: 'Nowhere', rarity: 'rare', sockets: [null] }, ['+12% to Fire Resistance (rune)'])).toEqual([]);
  });

  it('finds in a corrupted item an augment that went in before', () => {
    expect(augmentsFromLines(DATA, hat(1, { corrupted: true }), ['+7 to maximum Life (rune)'])).toEqual([['Touched Shard']]);
  });

  it('reads a line of several rows row by row', () => {
    expect(augmentsFromLines(DATA, hat(1), ['Gain 5 Foo (rune)', 'while Bar (rune)'])).toEqual([['Foo Rune']]);
  });

  it('finds none where nothing makes the lines, or the item has no socket for them', () => {
    expect(augmentsFromLines(DATA, hat(1), ['+18% to Fire Resistance (rune)', '+12% to Cold Resistance (rune)'])).toEqual([]);
    expect(augmentsFromLines(DATA, hat(3), ['+7% to Fire Resistance (rune)'])).toEqual([]);
    expect(augmentsFromLines(DATA, hat(2), ['Something else (rune)'])).toEqual([]);
    expect(augmentsFromLines(DATA, { base: 'Bare Hat', rarity: 'rare', sockets: [] }, ['+6% to Fire Resistance'])).toEqual([]);
  });

  it('gives the sockets empty for no lines', () => {
    expect(augmentsFromLines(DATA, hat(2, { sockets: ['Fire Rune', null] }), [])).toEqual([[null, null]]);
    expect(augmentsFromLines(DATA, { base: 'Bare Hat', rarity: 'rare', sockets: [] }, [' (rune)'])).toEqual([[]]);
  });

  it("throws without the augments' descriptions", () => {
    const { descriptions, ...without } = DATA;

    expect(descriptions).toBeDefined();
    expect(() => augmentsFromLines(without, hat(1), [])).toThrow("needs the augments' descriptions");
  });
});
