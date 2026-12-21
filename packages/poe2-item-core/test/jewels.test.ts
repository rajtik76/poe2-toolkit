/** An item's jewel sockets and the jewels in them, on a small set of bases, uniques and augments shaped as the extractors give them. */

import { describe, expect, it } from 'vitest';

import {
  jewelProblem,
  jewelSocketLimit,
  jewelSocketsMade,
  newItem,
  newUnique,
  socket,
  socketJewel,
  socketLimit,
  unsocketJewel,
  withJewels,
  withJewelSockets,
} from '../src/index';
import type { CoreAugment, CoreBase, ItemCoreData, ItemInstance } from '../src/index';

const base = (itemClass: string | null, classFlags: string[] | null, maxSockets: number | null, extra: Partial<CoreBase> = {}): CoreBase => ({
  itemClass,
  classFlags,
  maxSockets,
  maxQuality: 20,
  ...extra,
});

const augment = (slots: Record<string, string[]>, extra: Partial<CoreAugment> = {}): CoreAugment => ({
  slotClasses: slots,
  slotFlags: Object.fromEntries(Object.keys(slots).map((slot) => [slot, null])),
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: false,
  canSocketInCorruptedSanctified: false,
  ...extra,
});

const unique = (count: number, only: string[] | null = null): CoreBase => base(null, null, null, { maxQuality: null, jewelSockets: { count, only } });

const DATA: ItemCoreData = {
  items: {
    Garment: base('Body Armour', ['ARMOUR'], 2),
    'Iron Ring': base('Ring', ['JEWELLERY'], 0),
    'Stocky Mitts': base('Gloves', ['ARMOUR'], 1),
    'Vaal Cuirass': base('Body Armour', ['ARMOUR'], 2),
    Ruby: base('Jewel', null, 0),
    Emerald: base('Jewel', null, 0),
    'Time-Lost Ruby': base('Jewel', null, 0),
    'Iron Rune': base('SoulCore', null, 0),
    'Tabula Rasa': unique(6),
    "Sekhema's Resolve Fire": unique(1, ['Ruby']),
    "Kaom's Heart": base(null, null, null, { maxQuality: null, jewelSockets: null }),
  },
  augments: {
    // Cadigan's Epiphany as rune-extractor gives it: one jewel socket on gloves, socket-bound.
    "Cadigan's Epiphany": augment(
      { Gloves: ['Gloves'] },
      { socketBound: true, effectStats: [{ slot: 'Gloves', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] }] },
    ),
    // A stat of another slot, and another stat of this one: no jewel socket.
    'Iron Rune': augment(
      { Gloves: ['Gloves'], Helmets: ['Helmet'] },
      {
        effectStats: [
          { slot: 'Gloves', stats: [{ stat: 'local_armour_+%', value: 10 }] },
          { slot: 'Helmets', stats: [{ stat: 'dummy_display_stat_rune_create_jewel_socket', value: 1 }] },
        ],
      },
    ),
    'Lesser Rune of Leadership': augment({ 'All Equipment': [] }),
  },
};

const rare = (jewelBase: string): ItemInstance => ({ base: jewelBase, rarity: 'rare', sockets: [] });
const tabula = (): ItemInstance => newUnique(DATA, 'Garment', 'Tabula Rasa');

describe('newUnique', () => {
  it('makes a unique on its base with its own jewel sockets, all empty, in place of the augment sockets', () => {
    expect(tabula()).toEqual({
      base: 'Garment',
      rarity: 'unique',
      unique: 'Tabula Rasa',
      sockets: [],
      jewels: [null, null, null, null, null, null],
    });
    expect(socketLimit(DATA, { ...tabula(), corrupted: true })).toBe(0);
  });

  it('gives a unique without jewel sockets none, and one the data lacks none', () => {
    expect(newUnique(DATA, 'Vaal Cuirass', "Kaom's Heart")).toEqual({ base: 'Vaal Cuirass', rarity: 'unique', unique: "Kaom's Heart", sockets: [null, null] });
    expect(newUnique(DATA, 'Vaal Cuirass', 'No Such Unique').jewels).toBeUndefined();
  });
});

describe('jewelSocketLimit', () => {
  it("counts a unique's own jewel sockets, whatever its corruption", () => {
    expect(jewelSocketLimit(DATA, tabula())).toBe(6);
    expect(jewelSocketLimit(DATA, { ...tabula(), corrupted: true })).toBe(6);
    expect(jewelSocketLimit(DATA, newUnique(DATA, 'Iron Ring', "Sekhema's Resolve Fire"))).toBe(1);
  });

  it('counts none on a base, and none for a destroying augment or a base the data lacks', () => {
    expect(jewelSocketLimit(DATA, newItem(DATA, 'Vaal Cuirass', 'rare'))).toBe(0);
    expect(jewelSocketLimit(DATA, { base: 'Stocky Mitts', rarity: 'rare', sockets: [], socketsDestroyedBy: 'No Such Rune' })).toBe(0);
    expect(jewelSocketLimit(DATA, { base: 'No Such Base', rarity: 'rare', sockets: [], socketsDestroyedBy: "Cadigan's Epiphany" })).toBe(0);
  });
});

describe('jewelSocketsMade', () => {
  it("counts the jewel sockets an augment makes by its stat in a slot that applies to the base, and only there", () => {
    expect(jewelSocketsMade(DATA.items['Stocky Mitts']!, DATA.augments["Cadigan's Epiphany"]!)).toBe(1);
    expect(jewelSocketsMade(DATA.items['Vaal Cuirass']!, DATA.augments["Cadigan's Epiphany"]!)).toBe(0);
    expect(jewelSocketsMade(DATA.items['Stocky Mitts']!, DATA.augments['Iron Rune']!)).toBe(0);
    expect(jewelSocketsMade(DATA.items['Stocky Mitts']!, DATA.augments['Lesser Rune of Leadership']!)).toBe(0);
  });
});

describe("Cadigan's Epiphany", () => {
  it('destroys the augment sockets of gloves to make a jewel socket, and is kept as what destroyed them', () => {
    const gloves = socket(DATA, newItem(DATA, 'Stocky Mitts', 'rare'), 0, "Cadigan's Epiphany");

    expect(gloves).toEqual({ base: 'Stocky Mitts', rarity: 'rare', sockets: [], socketsDestroyedBy: "Cadigan's Epiphany", jewels: [null] });
    expect(socketLimit(DATA, gloves)).toBe(0);
    expect(jewelSocketLimit(DATA, gloves)).toBe(1);
    expect(socketJewel(DATA, gloves, 0, rare('Emerald')).jewels).toEqual([rare('Emerald')]);
  });

  it('destroys every augment socket, a socket-bound augment in another one too', () => {
    const exceptional = { ...newItem(DATA, 'Stocky Mitts', 'rare'), sockets: ["Cadigan's Epiphany", null] };

    expect(socket(DATA, exceptional, 1, "Cadigan's Epiphany")).toMatchObject({ sockets: [], jewels: [null] });
  });

  it('leaves the augment sockets of an augment that makes none', () => {
    expect(socket(DATA, newItem(DATA, 'Stocky Mitts', 'rare'), 0, 'Iron Rune')).toEqual({ base: 'Stocky Mitts', rarity: 'rare', sockets: ['Iron Rune'] });
  });
});

describe('jewelProblem', () => {
  it('lets a jewel that is not unique in any jewel socket of Tabula Rasa, a Time-Lost one too', () => {
    expect(jewelProblem(DATA, tabula(), 0, rare('Ruby'))).toBeNull();
    expect(jewelProblem(DATA, tabula(), 5, { base: 'Time-Lost Ruby', rarity: 'magic', sockets: [] })).toBeNull();
  });

  it('says why a jewel does not go in', () => {
    const fire = newUnique(DATA, 'Iron Ring', "Sekhema's Resolve Fire");

    expect(jewelProblem(DATA, tabula(), 0, rare('No Such Jewel'))).toBe('unknown');
    expect(jewelProblem(DATA, { ...tabula(), base: 'No Such Base' }, 0, rare('Ruby'))).toBe('unknown');
    expect(jewelProblem(DATA, { ...tabula(), unique: 'No Such Unique' }, 0, rare('Ruby'))).toBe('unknown');
    expect(jewelProblem(DATA, tabula(), 6, rare('Ruby'))).toBe('no-socket');
    expect(jewelProblem(DATA, tabula(), -1, rare('Ruby'))).toBe('no-socket');
    expect(jewelProblem(DATA, tabula(), 0.5, rare('Ruby'))).toBe('no-socket');
    expect(jewelProblem(DATA, newItem(DATA, 'Vaal Cuirass', 'rare'), 0, rare('Ruby'))).toBe('no-socket');
    expect(jewelProblem(DATA, tabula(), 0, { base: 'Iron Rune', rarity: 'normal', sockets: [] })).toBe('not-jewel');
    expect(jewelProblem(DATA, tabula(), 0, { base: 'Ruby', rarity: 'unique', unique: 'Grand Spectrum', sockets: [] })).toBe('unique');
    expect(jewelProblem(DATA, fire, 0, rare('Emerald'))).toBe('only');
    expect(jewelProblem(DATA, fire, 0, rare('Time-Lost Ruby'))).toBe('only');
    expect(jewelProblem(DATA, fire, 0, rare('Ruby'))).toBeNull();
  });
});

describe('socketJewel and unsocketJewel', () => {
  it('fills and empties one jewel socket, the other five kept', () => {
    const filled = socketJewel(DATA, socketJewel(DATA, tabula(), 0, rare('Ruby')), 3, rare('Emerald'));

    expect(filled.jewels).toEqual([rare('Ruby'), null, null, rare('Emerald'), null, null]);
    expect(unsocketJewel(filled, 0).jewels).toEqual([null, null, null, rare('Emerald'), null, null]);
    expect(socketJewel(DATA, filled, 3, rare('Ruby')).jewels![3]).toEqual(rare('Ruby'));
  });

  it('throws where the jewel does not go, and leaves an item without the socket as it is', () => {
    expect(() => socketJewel(DATA, tabula(), 0, { base: 'Ruby', rarity: 'unique', sockets: [] })).toThrow('Ruby does not go in jewel socket 0 of Tabula Rasa: unique');
    expect(() => socketJewel(DATA, newItem(DATA, 'Vaal Cuirass'), 0, rare('Ruby'))).toThrow('of Vaal Cuirass: no-socket');

    const cuirass = newItem(DATA, 'Vaal Cuirass');

    expect(unsocketJewel(cuirass, 0)).toBe(cuirass);
    expect(unsocketJewel(tabula(), -1)).toEqual(tabula());
  });
});

describe('withJewelSockets and withJewels', () => {
  it('sets how many jewel sockets the item has, the first kept, none for 0', () => {
    const one = socketJewel(DATA, tabula(), 0, rare('Ruby'));

    expect(withJewelSockets(one, 2).jewels).toEqual([rare('Ruby'), null]);
    expect(withJewelSockets(one, 0)).not.toHaveProperty('jewels');
    expect(withJewelSockets(newItem(DATA, 'Vaal Cuirass'), -1)).toEqual(newItem(DATA, 'Vaal Cuirass'));
  });

  it('puts the jewels of a list in by socket, those that do not go in left out', () => {
    const fire = newUnique(DATA, 'Iron Ring', "Sekhema's Resolve Fire");

    expect(withJewels(DATA, tabula(), [rare('Ruby'), null, { base: 'Ruby', rarity: 'unique', sockets: [] }, rare('Emerald')]).jewels).toEqual([
      rare('Ruby'),
      null,
      null,
      rare('Emerald'),
      null,
      null,
    ]);
    expect(withJewels(DATA, fire, [rare('Emerald')]).jewels).toEqual([null]);
    expect(withJewels(DATA, fire, [rare('Ruby'), rare('Ruby')]).jewels).toEqual([rare('Ruby')]);
    expect(withJewels(DATA, newItem(DATA, 'Vaal Cuirass'), [rare('Ruby')])).toEqual(newItem(DATA, 'Vaal Cuirass'));
  });
});
