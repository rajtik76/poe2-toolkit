/** An item's jewel sockets and the jewels in them, on a small set of bases, uniques and augments shaped as the extractors give them. */

import { describe, expect, it } from 'vitest';

import {
  jewelProblem,
  jewelSocketLimit,
  jewelsTaken,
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
  name: 'Base',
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

const unique = (): CoreBase => base(null, null, null, { maxQuality: null, rarity: 'unique' });

const DATA: ItemCoreData = {
  items: {
    Garment: base('Body Armour', ['ARMOUR'], 2),
    'Iron Ring': base('Ring', ['JEWELLERY'], 0),
    'Stocky Mitts': base('Gloves', ['ARMOUR'], 1),
    'Vaal Cuirass': base('Body Armour', ['ARMOUR'], 2),
    // Bejewelled: a jewel socket in place of one of its two augment sockets, none to gain.
    'Twilight Longsword': base('Two Hand Sword', ['WEAPON', 'MELEE'], 1, { socketCap: 1, jewelSockets: 1 }),
    Ruby: base('Jewel', null, 0, { name: 'Ruby' }),
    Emerald: base('Jewel', null, 0, { name: 'Emerald' }),
    'Time-Lost Ruby': base('Jewel', null, 0, { name: 'Time-Lost Ruby' }),
    'Iron Rune': base('SoulCore', null, 0),
    'Tabula Rasa': unique(),
    "Safrin's Resolve": unique(),
    "Kaom's Heart": unique(),
  },
  // "You can only Socket 1 Ruby Jewel in this item", and a mod of another stat.
  mods: {
    UniqueLoreweaveSekhemasResolveRuby1: { rolls: [{ stat: 'local_can_socket_x_ruby_jewels_exclude_disallowed_types', min: 1, max: 1 }] },
    NoRuby: { rolls: [{ stat: 'local_can_socket_x_ruby_jewels_exclude_disallowed_types', min: 0, max: 0 }] },
    Life: { rolls: [{ stat: 'base_maximum_life', min: 10, max: 20 }] },
  },
  // The uniques' definitions an app supplies.
  uniques: [
    { unique: 'Tabula Rasa', base: 'Garment', jewelSockets: 6, explicits: [] },
    { unique: "Safrin's Resolve", base: 'Iron Ring', jewelSockets: 1, explicits: [{ id: 'UniqueLoreweaveSekhemasResolveRuby1' }, { id: 'Life' }] },
    { unique: "Kaom's Heart", base: 'Vaal Cuirass', explicits: [] },
  ],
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
const tabula = (): ItemInstance => newUnique(DATA, 'Tabula Rasa');

describe('newUnique', () => {
  it('makes a unique on its base with its own jewel sockets, all empty, in place of the augment sockets', () => {
    expect(tabula()).toEqual({
      base: 'Garment',
      rarity: 'unique',
      unique: 'Tabula Rasa',
      sockets: [],
      jewels: [null, null, null, null, null, null],
    });
    // Corrupted, on a base that takes a socket past its limit: still none.
    const garment = { ...DATA, items: { ...DATA.items, Garment: base('Body Armour', ['ARMOUR'], 2, { socketCap: 4 }) } };

    expect(socketLimit(garment, { ...tabula(), corrupted: true, exceptional: true })).toBe(0);
  });

  it('gives a unique without jewel sockets its base\'s sockets and none, and a unique without a definition none', () => {
    expect(newUnique(DATA, "Kaom's Heart")).toEqual({ base: 'Vaal Cuirass', rarity: 'unique', unique: "Kaom's Heart", sockets: [null, null] });
    expect(jewelSocketLimit(DATA, { base: 'Vaal Cuirass', rarity: 'unique', unique: 'No Such Unique', sockets: [] })).toBe(0);
  });
});

describe('jewelSocketLimit', () => {
  it("counts a unique's own jewel sockets, whatever its corruption", () => {
    expect(jewelSocketLimit(DATA, tabula())).toBe(6);
    expect(jewelSocketLimit(DATA, { ...tabula(), corrupted: true })).toBe(6);
    expect(jewelSocketLimit(DATA, newUnique(DATA, "Safrin's Resolve"))).toBe(1);
  });

  it("makes a Bejewelled base with its jewel socket beside its augment socket, both empty, and takes a jewel in it", () => {
    const sword = newItem(DATA, 'Twilight Longsword', 'rare');

    expect(sword).toEqual({ base: 'Twilight Longsword', rarity: 'rare', sockets: [null], jewels: [null] });
    expect([socketLimit(DATA, sword), jewelSocketLimit(DATA, sword)]).toEqual([1, 1]);
    // No socket gained: corrupted, it keeps one.
    expect(socketLimit(DATA, { ...sword, corrupted: true })).toBe(1);
    expect(socketJewel(DATA, sword, 0, { base: 'Ruby', rarity: 'rare', sockets: [] }).jewels).toEqual([{ base: 'Ruby', rarity: 'rare', sockets: [] }]);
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
    const fire = newUnique(DATA, "Safrin's Resolve");

    expect(jewelProblem(DATA, tabula(), 0, rare('No Such Jewel'))).toBe('unknown');
    expect(jewelProblem(DATA, { ...tabula(), base: 'No Such Base' }, 0, rare('Ruby'))).toBe('unknown');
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

  it("takes the jewels the item's own mods name, at a value above 0, whatever the item is", () => {
    const ring = { ...newItem(DATA, 'Iron Ring', 'rare'), jewels: [null] };

    expect(jewelsTaken(DATA, newUnique(DATA, "Safrin's Resolve"))).toEqual(['Ruby']);
    expect(jewelsTaken(DATA, { ...ring, explicits: [{ id: 'UniqueLoreweaveSekhemasResolveRuby1', values: [1] }] })).toEqual(['Ruby']);
    // At 0, a stat of another kind, a mod the data lacks, no mods data: no word on it.
    expect(jewelsTaken(DATA, { ...ring, explicits: [{ id: 'NoRuby', values: [0] }, { id: 'Life', values: [12] }, { id: 'Gone', values: [] }] })).toBeNull();
    expect(jewelsTaken(DATA, { ...ring, base: 'No Such Base' })).toBeNull();
    expect(jewelsTaken({ items: DATA.items, augments: DATA.augments }, ring)).toBeNull();
  });

  it("takes the jewels Safrin's Resolve's \"You can only Socket Ruby Jewels\" names, and no word on gems that are no jewel", () => {
    const ring = { ...newItem(DATA, 'Iron Ring', 'rare'), jewels: [null] };
    const gems = {
      ...DATA,
      mods: {
        OnlyRuby: { rolls: [{ stat: 'local_can_only_socket_ruby_gems', min: 1, max: 1 }] },
        OnlyCorrupted: { rolls: [{ stat: 'local_can_only_socket_corrupted_gems', min: 1, max: 1 }] },
      },
    };

    expect(jewelsTaken(gems, { ...ring, explicits: [{ id: 'OnlyRuby', values: [1] }, { id: 'OnlyCorrupted', values: [1] }] })).toEqual(['Ruby']);
    expect(jewelsTaken(gems, { ...ring, explicits: [{ id: 'OnlyCorrupted', values: [1] }] })).toBeNull();
    // The stat has the base's name, the answer its id.
    const { Ruby: ruby, ...others } = DATA.items;

    expect(jewelsTaken({ ...gems, items: { ...others, 'Jewels/JewelStr': ruby! } }, { ...ring, explicits: [{ id: 'OnlyRuby', values: [1] }] })).toEqual(['Jewels/JewelStr']);
    // Both stats naming Rubies: Ruby once.
    expect(jewelsTaken({ ...gems, mods: { ...gems.mods, ...DATA.mods } }, { ...ring, explicits: [{ id: 'OnlyRuby', values: [1] }, { id: 'UniqueLoreweaveSekhemasResolveRuby1', values: [1] }] })).toEqual(['Ruby']);
  });

  it('throws for an item with mods and no mods data, and for a stat naming a jewel no base is', () => {
    const ring = { ...newItem(DATA, 'Iron Ring', 'rare'), jewels: [null] };
    const sapphire = { ...DATA, mods: { Only: { rolls: [{ stat: 'local_can_socket_x_sapphire_jewels_exclude_disallowed_types', min: 1, max: 1 }] } } };

    expect(() => jewelsTaken({ items: DATA.items, augments: DATA.augments }, newUnique(DATA, "Safrin's Resolve"))).toThrow(
      "Safrin's Resolve has mods, and the data has none to read what goes in its sockets: give data.mods",
    );
    expect(() => jewelsTaken({ items: DATA.items, augments: DATA.augments }, { ...ring, explicits: [{ id: 'Life', values: [12] }] })).toThrow('Iron Ring has mods');
    expect(() => jewelsTaken(sapphire, { ...ring, explicits: [{ id: 'Only', values: [1] }] })).toThrow(
      'Iron Ring can only socket sapphire jewels (local_can_socket_x_sapphire_jewels_exclude_disallowed_types), which no jewel base of the data is',
    );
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

  it("takes Hinekora's Lock off the item changed; one put together keeps it", () => {
    const locked: ItemInstance = { ...tabula(), hinekorasLock: true };
    const filled = withJewels(DATA, locked, [rare('Ruby')]);

    expect(filled).toEqual({ ...locked, jewels: [rare('Ruby'), null, null, null, null, null] });
    expect(socketJewel(DATA, locked, 0, rare('Ruby'))).toEqual({ ...tabula(), jewels: filled.jewels });
    expect(unsocketJewel(filled, 0)).toEqual(tabula());
    expect(unsocketJewel(filled, 6)).toBe(filled);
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
    const fire = newUnique(DATA, "Safrin's Resolve");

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
    // More jewel sockets than it may have: as many as it may.
    expect(withJewels(DATA, { ...newItem(DATA, 'Iron Ring'), jewels: Array.from({ length: 10 }, () => null) }, [rare('Ruby')])).not.toHaveProperty('jewels');
    expect(withJewels(DATA, { ...tabula(), jewels: Array.from({ length: 10 }, () => null) }, [])).toMatchObject({ jewels: [null, null, null, null, null, null] });
  });
});
