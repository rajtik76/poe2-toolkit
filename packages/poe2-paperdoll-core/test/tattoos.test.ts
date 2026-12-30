/** The runes on the body: which goes in which socket, and what they give. */

import { describe, expect, it } from 'vitest';

import { tattooProblem, tattooStats, wornTattoos } from '../src/index';
import type { DollAugmentRules, PaperdollCoreData } from '../src/index';

const rune = (slots: Record<string, string[]>, more: Partial<DollAugmentRules> = {}): DollAugmentRules => ({
  slotClasses: slots,
  slotFlags: Object.fromEntries(Object.keys(slots).map((slot) => [slot, slot === 'Armour' ? 'ARMOUR' : null])),
  effectStats: Object.keys(slots).map((slot) => ({ slot, stats: [{ stat: `stat_of_${slot}`, value: 5 }] })),
  canSocketInMartialArtistSlots: true,
  ...more,
});

const DATA: PaperdollCoreData = {
  layout: { slots: [], tattoos: { sockets: ['Helmet', 'Body Armour', 'Body Armour', 'Gloves', 'Boots'].map((itemClass) => ({ itemClass })) } },
  items: {},
  mods: {},
  augments: {
    // A line for weapons and one for all armour, as a Storm Rune.
    Storm: rune({ Weapon: ['Wand'], Armour: [] }),
    // All equipment, as a Robust Rune.
    Robust: rune({ All: [] }),
    Chase: rune({ Boots: ['Boots'] }),
    Wands: rune({ Weapon: ['Wand'] }),
    // The game keeps it off the body.
    Kept: rune({ Armour: [] }, { canSocketInMartialArtistSlots: false }),
    Old: rune({ Boots: ['Boots'] }),
  },
};

delete (DATA.augments!.Old as Partial<DollAugmentRules>).effectStats;

describe('tattooProblem', () => {
  it("takes a rune with a line for the socket's item class, for armour or for all equipment", () => {
    expect([0, 1, 2, 3, 4].map((index) => tattooProblem(DATA, index, 'Storm'))).toEqual([null, null, null, null, null]);
    expect([tattooProblem(DATA, 0, 'Robust'), tattooProblem(DATA, 4, 'Chase'), tattooProblem(DATA, 3, 'Chase')]).toEqual([null, null, 'slot']);
    expect([tattooProblem(DATA, 0, 'Wands'), tattooProblem(DATA, 0, 'Kept'), tattooProblem(DATA, 0, 'constructor'), tattooProblem(DATA, 5, 'Storm')]).toEqual(['slot', 'slot', 'unknown', 'no-socket']);
    expect(tattooProblem({ layout: DATA.layout, items: {}, mods: {} }, 0, 'Storm')).toBe('unknown');
  });
});

describe('wornTattoos and tattooStats', () => {
  const runes = ['Storm', null, 'Wands', 'Nothing', 'Chase'];

  it('gives each socket its rune, the slots of it that apply and why it does not go there', () => {
    expect(wornTattoos(DATA, runes)).toEqual([
      { itemClass: 'Helmet', rune: 'Storm', slots: ['Armour'], problem: null },
      { itemClass: 'Body Armour', rune: null, slots: [], problem: null },
      { itemClass: 'Body Armour', rune: 'Wands', slots: [], problem: 'slot' },
      { itemClass: 'Gloves', rune: 'Nothing', slots: [], problem: 'unknown' },
      { itemClass: 'Boots', rune: 'Chase', slots: ['Boots'], problem: null },
    ]);
    // Fewer runes than sockets, and data from before the sockets.
    expect(wornTattoos(DATA, []).map(({ rune: each }) => each)).toEqual([null, null, null, null, null]);
    expect(wornTattoos({ ...DATA, layout: { slots: [] } }, runes)).toEqual([]);
  });

  it('gives the stats of the lines that apply, none of a rune that does not go there', () => {
    expect(tattooStats(DATA, runes)).toEqual([{ stat: 'stat_of_Armour', value: 5 }, { stat: 'stat_of_Boots', value: 5 }]);
    // A rune of data from before the stats.
    expect(tattooStats(DATA, [null, null, null, null, 'Old'])).toEqual([]);
  });
});
