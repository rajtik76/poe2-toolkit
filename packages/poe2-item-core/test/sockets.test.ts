/** An item's sockets and the augments in them, on a small set of bases and augments shaped as the extractors give them. */

import { describe, expect, it } from 'vitest';

import { augmentSlots, augmentsTaken, newItem, socket, socketedAugments, socketProblem, unsocket, withAugments, withQuality, withSockets } from '../src/index';
import type { CoreAugment, CoreBase, ItemCoreData, ItemInstance } from '../src/index';

function augment(slots: Record<string, [string[], string | null]>, extra: Partial<CoreAugment> = {}): CoreAugment {
  return {
    slotClasses: Object.fromEntries(Object.entries(slots).map(([slot, [classes]]) => [slot, classes])),
    slotFlags: Object.fromEntries(Object.entries(slots).map(([slot, [, flag]]) => [slot, flag])),
    limit: null,
    socketBound: false,
    canSocketInUniqueItems: true,
    canSocketInJewellery: true,
    canSocketInCorruptedSanctified: true,
    ...extra,
  };
}

const base = (itemClass: string | null, classFlags: string[] | null, maxSockets: number | null, maxQuality: number | null = 20): CoreBase => ({
  name: 'Base',
  itemClass,
  classFlags,
  maxSockets,
  maxQuality,
});

const DATA: ItemCoreData = {
  items: {
    'Vaal Cuirass': base('Body Armour', ['ARMOUR'], 2),
    'Makeshift Crossbow': base('Crossbow', ['WEAPON'], 2),
    'Withered Wand': base('Wand', ['ONE_HAND'], 1),
    'Iron Ring': base('Ring', ['JEWELLERY'], 0, 0),
    "Kaom's Heart": base(null, null, null, null),
  },
  augments: {
    // A rune of the game's kind: a martial weapon by its flag, a wand or a staff by its classes, armour by its flag.
    'Iron Rune': augment({ 'Martial Weapon': [[], 'WEAPON'], 'Wand or Staff': [['Wand', 'Staff'], null], Armour: [[], 'ARMOUR'] }),
    'Lesser Rune of Leadership': augment({ 'All Equipment': [[], null] }),
    "Amanamu's Gaze": augment({ Helmets: [['Helmet'], null], 'Body Armours': [['Body Armour'], null] }, { socketBound: true }),
    'Soul Core of Tacati': augment({ Armour: [[], 'ARMOUR'] }, { limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' } }),
    'Soul Core of Atmohua': augment({ Armour: [[], 'ARMOUR'] }, { limit: { id: 'GenericLimit1', shared: false, count: 1, label: '1' } }),
    'Passion of Aldur': augment(
      { Armour: [[], 'ARMOUR'] },
      { limit: { id: 'AldursLegacyLimit1', shared: true, count: 1, label: "1 Aldur's Legacy" }, canSocketInUniqueItems: false, canSocketInJewellery: false },
    ),
    'Breath of Aldur': augment({ Armour: [[], 'ARMOUR'] }, { limit: { id: 'AldursLegacyLimit1', shared: true, count: 1, label: "1 Aldur's Legacy" } }),
    'Desecrated Rune': augment({ 'All Equipment': [[], null] }, { canSocketInCorruptedSanctified: false }),
  },
};

const cuirass: ItemInstance = { base: 'Vaal Cuirass', rarity: 'rare', sockets: [null, null] };

describe('augmentSlots', () => {
  it("takes a slot by the base's class or by its flag, and one that names neither on any base", () => {
    const iron = DATA.augments['Iron Rune']!;

    expect(augmentSlots(DATA.items['Makeshift Crossbow']!, iron)).toEqual(['Martial Weapon']);
    expect(augmentSlots(DATA.items['Withered Wand']!, iron)).toEqual(['Wand or Staff']);
    expect(augmentSlots(DATA.items['Vaal Cuirass']!, iron)).toEqual(['Armour']);
    expect(augmentSlots(DATA.items['Vaal Cuirass']!, DATA.augments["Amanamu's Gaze"]!)).toEqual(['Body Armours']);
    expect(augmentSlots(DATA.items['Iron Ring']!, DATA.augments['Lesser Rune of Leadership']!)).toEqual(['All Equipment']);
  });

  it('takes nothing on a base without a class or flags but a slot that names neither', () => {
    expect(augmentSlots(DATA.items["Kaom's Heart"]!, DATA.augments['Iron Rune']!)).toEqual([]);
    expect(augmentSlots(DATA.items["Kaom's Heart"]!, DATA.augments['Lesser Rune of Leadership']!)).toEqual(['All Equipment']);
  });

  it('takes augments in jewellery socketable as other gear as that gear: armour', () => {
    const grasping: CoreBase = { ...DATA.items['Iron Ring']!, maxSockets: 1, socketsAs: 'Gloves' };
    const gloves = augment({ Gloves: [['Gloves'], null], Helmets: [['Helmet'], null] });

    expect(augmentSlots(grasping, DATA.augments['Iron Rune']!)).toEqual(['Armour']);
    expect(augmentSlots(grasping, gloves)).toEqual(['Gloves']);
    expect(augmentSlots({ ...grasping, socketsAs: null }, DATA.augments['Iron Rune']!)).toEqual([]);
  });

  it('reads a slot the flags leave out as one of its classes alone', () => {
    const classesOnly = { ...augment({}), slotClasses: { Helmets: ['Helmet'] }, slotFlags: {} };

    expect(augmentSlots(base('Helmet', [], 1), classesOnly)).toEqual(['Helmets']);
  });
});

describe('newItem and withSockets', () => {
  it('makes an item with as many empty sockets as its base rolls, none for a base without them', () => {
    expect(newItem(DATA, 'Vaal Cuirass')).toEqual({ base: 'Vaal Cuirass', rarity: 'normal', sockets: [null, null] });
    expect(newItem(DATA, "Kaom's Heart", 'unique').sockets).toEqual([]);
    expect(newItem(DATA, 'Nothing').sockets).toEqual([]);
  });

  it('keeps the first sockets with what they hold, adds empty ones, and takes none below zero', () => {
    const held = { ...cuirass, sockets: ['Iron Rune', 'Iron Rune'] };

    expect(withSockets(held, 3).sockets).toEqual(['Iron Rune', 'Iron Rune', null]);
    expect(withSockets(held, 1).sockets).toEqual(['Iron Rune']);
    expect(withSockets(held, -1).sockets).toEqual([]);
  });
});

describe('augmentsTaken', () => {
  // "Only Soul Cores can be Socketed in this item", "...Runes", at 0, and of gems: Atziri's Splendour's and others'.
  const data: ItemCoreData = {
    ...DATA,
    augments: {
      ...DATA.augments,
      'Soul Core of Tacati': { ...DATA.augments['Soul Core of Tacati']!, type: 'Soul Core' },
      'Iron Rune': { ...DATA.augments['Iron Rune']!, type: 'Rune' },
    },
    mods: {
      OnlyCores: { rolls: [{ stat: 'local_can_only_socket_soul_cores', min: 1, max: 1 }] },
      OnlyRunes: { rolls: [{ stat: 'local_can_only_socket_runes', min: 1, max: 1 }] },
      NoCores: { rolls: [{ stat: 'local_can_only_socket_soul_cores', min: 0, max: 0 }] },
      OnlyCorrupted: { rolls: [{ stat: 'local_can_only_socket_corrupted_gems', min: 1, max: 1 }] },
    },
  };
  const only = (...ids: string[]): ItemInstance => ({ ...cuirass, explicits: ids.map((id) => ({ id, values: [] })) });

  it('takes the kinds of augment its mods name, nothing said by none, a stat at 0 or one of gems', () => {
    expect(augmentsTaken(data, only('OnlyCores'))).toEqual(['soul_cores']);
    expect(augmentsTaken(data, only('OnlyCores', 'OnlyRunes'))).toEqual(['soul_cores', 'runes']);
    expect(augmentsTaken(data, only('NoCores', 'OnlyCorrupted'))).toBeNull();
    expect(augmentsTaken(data, cuirass)).toBeNull();
    expect(augmentsTaken(data, { ...cuirass, base: 'Nothing' })).toBeNull();
  });

  it('keeps another kind out of a socket, and an augment of no kind', () => {
    expect(socketProblem(data, only('OnlyCores'), 0, 'Soul Core of Tacati')).toBeNull();
    expect(socketProblem(data, only('OnlyCores'), 0, 'Iron Rune')).toBe('only');
    expect(socketProblem(data, only('OnlyCores'), 0, 'Lesser Rune of Leadership')).toBe('only');
    expect(() => socketProblem({ items: DATA.items, augments: data.augments }, only('OnlyCores'), 0, 'Iron Rune')).toThrow('Vaal Cuirass has mods');
  });
});

describe('socketProblem', () => {
  it('lets an augment in a socket where a slot of it applies', () => {
    expect(socketProblem(DATA, cuirass, 0, 'Iron Rune')).toBeNull();
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Iron Rune', null] }, 0, 'Iron Rune')).toBeNull();
  });

  it('says why an augment does not go in', () => {
    const ring: ItemInstance = { base: 'Iron Ring', rarity: 'rare', sockets: [null] };
    const wand: ItemInstance = { base: 'Withered Wand', rarity: 'magic', sockets: [null] };

    expect(socketProblem(DATA, cuirass, 0, 'Nothing')).toBe('unknown');
    expect(socketProblem(DATA, { ...cuirass, base: 'Nothing' }, 0, 'Iron Rune')).toBe('unknown');
    expect([2, -1, 0.5].map((index) => socketProblem(DATA, cuirass, index, 'Iron Rune'))).toEqual(['no-socket', 'no-socket', 'no-socket']);
    expect(socketProblem(DATA, wand, 0, 'Soul Core of Tacati')).toBe('slot');
    expect(socketProblem(DATA, { ...cuirass, rarity: 'unique', unique: "Kaom's Heart" }, 0, 'Passion of Aldur')).toBe('unique');
    expect(socketProblem(DATA, ring, 0, 'Passion of Aldur')).toBe('slot');
    expect(socketProblem(DATA, { ...ring, base: 'Iron Ring' }, 0, 'Lesser Rune of Leadership')).toBeNull();
    expect(socketProblem(DATA, { ...cuirass, corrupted: true }, 0, 'Desecrated Rune')).toBe('corrupted');
    expect(socketProblem(DATA, { ...cuirass, sanctified: true }, 0, 'Desecrated Rune')).toBe('corrupted');
  });

  it('lets an augment of every slot in a base the data gives no class flags', () => {
    expect(socketProblem(DATA, { base: "Kaom's Heart", rarity: 'unique', sockets: [null] }, 0, 'Lesser Rune of Leadership')).toBeNull();
  });

  it('keeps an augment out of jewellery where it does not go there', () => {
    const jewelled: ItemCoreData = { ...DATA, items: { ...DATA.items, Ring: base('Ring', ['JEWELLERY', 'ARMOUR'], 1) } };

    expect(socketProblem(jewelled, { base: 'Ring', rarity: 'rare', sockets: [null] }, 0, 'Passion of Aldur')).toBe('jewellery');
  });

  it('counts a shared limit without an id as the augment alone', () => {
    const nameless = { limit: { id: '', shared: true, count: 1, label: '1 Ancient Augment' } };
    const data: ItemCoreData = { ...DATA, augments: { ...DATA.augments, A: augment({ Armour: [[], 'ARMOUR'] }, nameless), B: augment({ Armour: [[], 'ARMOUR'] }, nameless) } };

    expect(socketProblem(data, { ...cuirass, sockets: ['A', null] }, 1, 'B')).toBeNull();
    expect(socketProblem(data, { ...cuirass, sockets: ['A', null] }, 1, 'A')).toBe('limit');
  });

  it('finds no prototype member by its name', () => {
    expect(socketProblem(DATA, cuirass, 0, 'constructor')).toBe('unknown');
    expect(socketProblem(DATA, { ...cuirass, base: 'toString' }, 0, 'Iron Rune')).toBe('unknown');
    expect(socketProblem(DATA, { ...cuirass, sockets: ['constructor', null] }, 1, 'Soul Core of Tacati')).toBeNull();
    expect(newItem(DATA, 'constructor').sockets).toEqual([]);
    expect(socketedAugments(DATA, { ...cuirass, base: 'toString', sockets: ['valueOf'] })).toEqual({ augments: [{ id: 'valueOf', slots: [] }], augmentSlots: [] });
  });

  it("counts a limit over the item's other sockets: the augment alone, or every augment of a shared limit", () => {
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Soul Core of Tacati', null] }, 1, 'Soul Core of Tacati')).toBe('limit');
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Soul Core of Tacati', null] }, 1, 'Soul Core of Atmohua')).toBeNull();
    // The socket being replaced does not count.
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Soul Core of Tacati', null] }, 0, 'Soul Core of Tacati')).toBeNull();
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Passion of Aldur', null] }, 1, 'Breath of Aldur')).toBe('limit');
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Soul Core of Tacati', 'Nothing'] }, 0, 'Breath of Aldur')).toBeNull();
  });

  it('keeps a socket-bound augment in its socket, and lets the same one in again', () => {
    const bound = { ...cuirass, sockets: ["Amanamu's Gaze", null] };

    expect(socketProblem(DATA, bound, 0, 'Iron Rune')).toBe('socket-bound');
    expect(socketProblem(DATA, bound, 0, "Amanamu's Gaze")).toBeNull();
    expect(socketProblem(DATA, { ...cuirass, sockets: ['Nothing', null] }, 0, 'Iron Rune')).toBeNull();
  });
});

describe('socket and unsocket', () => {
  it('puts an augment in a socket and takes it out, the item given left as it was', () => {
    const held = socket(DATA, cuirass, 1, 'Iron Rune');

    expect(held.sockets).toEqual([null, 'Iron Rune']);
    expect(cuirass.sockets).toEqual([null, null]);
    expect(unsocket(held, 1).sockets).toEqual([null, null]);
    expect([unsocket(held, 2), unsocket(held, -1)]).toEqual([held, held]);
  });

  it('throws, saying why, where the augment does not go', () => {
    expect(() => socket(DATA, cuirass, 0, 'Lesser Rune of Leadership')).not.toThrow();
    expect(() => socket(DATA, { ...cuirass, base: 'Withered Wand' }, 0, 'Soul Core of Tacati')).toThrow(
      'Soul Core of Tacati does not go in socket 0 of Withered Wand: slot',
    );
  });

  it("takes Hinekora's Lock off the item changed, not off the one given or one left as it is", () => {
    const locked: ItemInstance = { ...cuirass, sockets: ['Iron Rune', null], hinekorasLock: true };

    expect(socket(DATA, locked, 1, 'Iron Rune')).toEqual({ ...cuirass, sockets: ['Iron Rune', 'Iron Rune'] });
    expect(unsocket(locked, 0)).toEqual(cuirass);
    expect(unsocket(locked, 2)).toBe(locked);
    expect(locked.hinekorasLock).toBe(true);
  });
});

describe('withQuality and withAugments', () => {
  it("keeps the quality to the base's most, none for a base that takes none or the data lacks", () => {
    expect(withQuality(DATA, cuirass, 50)).toEqual({ ...cuirass, quality: 20 });
    expect(withQuality(DATA, { ...cuirass, quality: 20 }, 0)).toEqual(cuirass);
    expect(withQuality(DATA, { base: 'Iron Ring', rarity: 'rare', quality: 20, sockets: [] }, 20)).toEqual({ base: 'Iron Ring', rarity: 'rare', sockets: [] });
    expect(withQuality(DATA, { ...cuirass, base: 'Nothing' }, 20)).not.toHaveProperty('quality');
    expect(withQuality(DATA, cuirass, -5)).toEqual(cuirass);
  });

  it('gives the quality its kind, keeps it for another amount, and drops it with the quality', () => {
    const mana = withQuality(DATA, cuirass, 10, 'JewelleryQualityMana');

    expect(mana).toEqual({ ...cuirass, quality: 10, qualityType: 'JewelleryQualityMana' });
    expect(withQuality(DATA, mana, 20)).toEqual({ ...mana, quality: 20 });
    expect(withQuality(DATA, mana, 0)).toEqual(cuirass);
  });

  it('puts each augment where it goes, by socket, and leaves the rest empty', () => {
    const shield: ItemInstance = { ...cuirass, sockets: ['Iron Rune', 'Iron Rune'] };

    expect(withAugments(DATA, shield, ['Soul Core of Tacati', 'Soul Core of Tacati']).sockets).toEqual(['Soul Core of Tacati', null]);
    expect(withAugments(DATA, shield, [null, 'Nothing', 'Iron Rune']).sockets).toEqual([null, null]);
  });

  it("keeps Hinekora's Lock on an item put together", () => {
    const locked: ItemInstance = { ...cuirass, hinekorasLock: true };

    expect(withAugments(DATA, locked, ['Iron Rune'])).toEqual({ ...locked, sockets: ['Iron Rune', null] });
    expect(withQuality(DATA, locked, 20)).toEqual({ ...locked, quality: 20 });
    expect(withSockets(locked, 1)).toEqual({ ...locked, sockets: [null] });
  });
});

describe('socketedAugments', () => {
  it("gives tooltip-core the augments in the item's sockets and their slots that apply to it, each once", () => {
    const held = { ...cuirass, sockets: ['Iron Rune', null, 'Lesser Rune of Leadership', 'Iron Rune', 'Nothing'] };

    expect(socketedAugments(DATA, held)).toEqual({
      augments: [
        { id: 'Iron Rune', slots: ['Armour'] },
        { id: 'Lesser Rune of Leadership', slots: ['All Equipment'] },
        { id: 'Iron Rune', slots: ['Armour'] },
        // One the data lacks, for the tooltip to report.
        { id: 'Nothing', slots: [] },
      ],
      augmentSlots: ['Armour', 'All Equipment'],
    });
  });

  it('names no slot for a base the data lacks', () => {
    expect(socketedAugments(DATA, { base: 'Nothing', rarity: 'normal', sockets: ['Iron Rune'] }).augmentSlots).toEqual([]);
  });
});
