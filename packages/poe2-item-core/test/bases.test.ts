/** Bases by their ids: those of one name are each its own, and one only a unique is on takes no other item. */

import { describe, expect, it } from 'vitest';

import { assembleItem, itemBase } from '../src/index';
import type { AssembleData, CoreBase, ItemParts , ItemPartsError } from '../src/index';

const sceptre = (extra: Partial<CoreBase> = {}): CoreBase => ({
  name: 'Shrine Sceptre',
  itemClass: 'Sceptre',
  classFlags: [],
  maxSockets: 1,
  maxQuality: 20,
  modDomain: 'Item',
  tags: ['default'],
  rarities: ['normal', 'magic', 'rare', 'unique'],
  ...extra,
});

const DATA: AssembleData = {
  items: {
    'Sceptres/Fire': sceptre(),
    'Sceptres/Ice': sceptre({ maxSockets: 2, uniqueOnly: false }),
    'Sceptres/Unique1': sceptre({ uniqueOnly: true }),
    Palm: { name: 'Palm of the Dreamer', itemClass: null, classFlags: null, maxSockets: null, maxQuality: null, rarity: 'unique' },
  },
  augments: {},
  mods: {},
  uniques: [{ unique: 'Palm', base: 'Sceptres/Unique1', explicits: [] }],
};

function problemsOf(parts: ItemParts): unknown {
  try {
    assembleItem(DATA, parts);
  } catch (error) {
    return (error as ItemPartsError).problems;
  }

  return [];
}

describe('itemBase', () => {
  it('finds a base by its id, never by its name', () => {
    expect(itemBase(DATA, { base: 'Sceptres/Ice' })).toBe(DATA.items['Sceptres/Ice']);
    expect(itemBase(DATA, { base: 'Shrine Sceptre' })).toBeUndefined();
    expect(itemBase(DATA, { base: 'constructor' })).toBeUndefined();
  });
});

describe('assembleItem: bases of one name', () => {
  it('reads the item as the base of its id', () => {
    expect(assembleItem(DATA, { base: 'Sceptres/Fire', rarity: 'rare' }).sockets).toEqual([null]);
    expect(assembleItem(DATA, { base: 'Sceptres/Ice', rarity: 'rare' }).sockets).toEqual([null, null]);
    expect(problemsOf({ base: 'Shrine Sceptre' })).toEqual([{ part: 'base', id: 'Shrine Sceptre', problem: 'unknown' }]);
  });

  it('keeps a base only a unique is on for that unique', () => {
    expect(assembleItem(DATA, { unique: 'Palm' })).toMatchObject({ base: 'Sceptres/Unique1', unique: 'Palm' });
    expect(problemsOf({ base: 'Sceptres/Unique1', rarity: 'rare' })).toEqual([{ part: 'base', id: 'Sceptres/Unique1', problem: 'not-on-base' }]);
  });
});
