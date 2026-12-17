/** An item as item-core holds it, as buildTooltip's item input. */

import type { CoreAugment, CoreBase, ItemInstance } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, itemInstanceInput } from '../src/index';
import type { ItemInstanceData, TooltipAugment, TooltipItem, Line } from '../src/index';
import { augment, DATA, DESCRIPTIONS, item, mod } from './fixture';

const base = (extra: Partial<TooltipItem> = {}): TooltipItem & CoreBase => ({
  ...item(extra),
  itemClass: 'Helmet',
  classFlags: ['ARMOUR'],
  maxSockets: 1,
  maxQuality: 20,
});

const core = (extra: Partial<TooltipAugment> = {}): TooltipAugment & CoreAugment => ({
  ...augment(extra),
  slotClasses: { Helmets: ['Helmet'] },
  slotFlags: { Helmets: null },
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
});

const DATA_IN: ItemInstanceData = {
  items: {
    'Iron Hat': base({ implicits: ['HatLife', 'HatMana'] }),
    'Crown of Eyes': base({ rarity: 'unique', flavourText: ['Eyes everywhere.'] }),
  },
  augments: { 'Iron Rune': core({ effects: ['Helmets: +5 to Strength'] }) },
  mods: { HatLife: mod([['base_maximum_life', 10, 20]]), HatMana: mod([['base_maximum_mana', 5, 9]]), Fire: mod([['base_fire_damage_resistance_%', 6, 10]]) },
};

const hat = (extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: 'Iron Hat', rarity: 'rare', sockets: [null], ...extra });
const text = (line: Line): string => line.map((span) => span.text).join('');

describe('itemInstanceInput', () => {
  it("gives the base, its rarity, the implicits at their rolls (the others at their range) and the explicits", () => {
    const input = itemInstanceInput(DATA_IN, hat({ quality: 20, implicits: [{ id: 'HatLife', values: [15] }], explicits: [{ id: 'Fire', values: [8] }] }));

    expect(input).toEqual({
      kind: 'item',
      name: 'Iron Hat',
      item: DATA_IN.items['Iron Hat'],
      mods: DATA_IN.mods,
      rarity: 'rare',
      quality: 20,
      implicits: [{ id: 'HatLife', values: [15] }, 'HatMana'],
      explicits: [{ id: 'Fire', values: [8] }],
    });
  });

  it("gives a unique by its base, the unique's name as its title and its flavour text, and a corrupted item as such", () => {
    const input = itemInstanceInput(DATA_IN, hat({ rarity: 'unique', unique: 'Crown of Eyes', corrupted: true }));

    expect(input).toMatchObject({ name: 'Iron Hat', title: 'Crown of Eyes', flavourText: ['Eyes everywhere.'], rarity: 'unique', corrupted: true });
  });

  it('gives the augments in its sockets and their slots that apply to it, and what writes them', () => {
    const descriptions = DESCRIPTIONS as unknown as NonNullable<ItemInstanceData['descriptions']>;
    const input = itemInstanceInput({ ...DATA_IN, descriptions, modLadders: {} }, hat({ sockets: ['Iron Rune'] }));

    expect(input).toMatchObject({ augments: [{ augment: DATA_IN.augments['Iron Rune'] }], augmentSlots: ['Helmets'], descriptions, modLadders: {} });
    expect(buildTooltip(input!, DATA).sections.flat().map(text)).toContain('+5 to Strength');
  });

  it('gives nothing for a base or a unique the data does not have', () => {
    expect(itemInstanceInput(DATA_IN, hat({ base: 'Nothing' }))).toBeNull();
    expect(itemInstanceInput(DATA_IN, hat({ unique: 'Nowhere' }))).toBeNull();
  });

  it('takes a base of no implicits', () => {
    expect(itemInstanceInput(DATA_IN, hat({ base: 'Crown of Eyes' }))?.implicits).toEqual([]);
  });
});
