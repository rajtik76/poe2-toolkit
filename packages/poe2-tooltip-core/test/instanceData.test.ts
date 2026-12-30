/** The part of the data some items need: the same tooltips from it as from the whole. */

import type { CoreAugment, CoreBase, ItemInstance } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, instanceData, itemInstanceInput } from '../src/index';
import type { ItemInstanceData, TooltipAugment, TooltipItem, TooltipMod } from '../src/index';
import { augment, DATA, DESCRIPTIONS, item, mod } from './fixture';

const base = (extra: Partial<TooltipItem> = {}): TooltipItem & CoreBase => ({
  ...item({ tags: ['helmet', 'default'], ...extra }),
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

/** A rung of the life ladder: a helmet rolls it. */
const life = (tier: number, level: number): TooltipMod =>
  mod([['base_maximum_life', 10 * tier, 10 * tier + 5]], { domain: 'Item', group: 'Life', tier, level, spawnWeights: [{ tag: 'helmet', weight: 1000 }] });

const DATA_IN: ItemInstanceData = {
  items: {
    'Iron Hat': base({ implicits: ['HatPhys'] }),
    'Crown of Eyes': base({ rarity: 'unique' }),
    'Leather Cap': base(),
  },
  augments: {
    'Iron Rune': core({ effects: ['Helmets: +5 to Strength'], effectStats: [{ slot: 'Helmets', stats: [{ stat: 'local_attack_speed_+%', value: 5 }] }] }),
    'Desert Rune': core({ bondedStats: [{ slot: 'Helmets', stats: [{ stat: 'base_fire_damage_resistance_%', value: 10 }] }] }),
    'Storm Rune': core(),
  },
  mods: {
    HatPhys: mod([['local_physical_damage_+%', 10, 20]]),
    Life1: life(1, 1),
    Life2: life(2, 10),
    Life3: life(3, 20),
    Fire: mod([
      ['local_minimum_added_fire_damage', 1, 2],
      ['local_maximum_added_fire_damage', 3, 4],
    ]),
    Unused: mod([['unused_stat', 1, 2]], { group: 'Unused', domain: 'Item', tier: 1, spawnWeights: [] }),
  },
  descriptions: DESCRIPTIONS as unknown as NonNullable<ItemInstanceData['descriptions']>,
};

const ITEMS: ItemInstance[] = [
  { base: 'Iron Hat', rarity: 'rare', sockets: ['Iron Rune', null], explicits: [{ id: 'Life2', values: [25] }, { id: 'Fire', values: [1, 3] }] },
  { base: 'Iron Hat', rarity: 'unique', unique: 'Crown of Eyes', sockets: ['Desert Rune'], implicits: [{ id: 'HatPhys', values: [15] }] },
];

describe('instanceData', () => {
  it('picks the bases, the uniques, the augments and the mods the items read, and the blocks that write them', () => {
    const picked = instanceData(DATA_IN, ITEMS);

    expect(Object.keys(picked.items)).toEqual(['Iron Hat', 'Crown of Eyes']);
    expect(Object.keys(picked.augments)).toEqual(['Iron Rune', 'Desert Rune']);
    expect(Object.keys(picked.mods)).toEqual(['HatPhys', 'Life2', 'Fire']);
    // The whole ladder of a mod's group, for its tier.
    expect(Object.keys(picked.modLadders!)).toEqual(['Life1', 'Life2', 'Life3']);
    // In the file's order; an augment's bonded stat the file does not write is left out.
    expect((picked.descriptions as { blocks: { stats: string[] }[] }).blocks.map((block) => block.stats[0])).toEqual([
      'base_maximum_life',
      'local_physical_damage_+%',
      'local_minimum_added_fire_damage',
      'local_attack_speed_+%',
    ]);
  });

  it('picks the runes on the body, given beside the items, and the blocks that write them', () => {
    const picked = instanceData(DATA_IN, [], ['Iron Rune', null, 'Gone']);

    expect(Object.keys(picked.augments)).toEqual(['Iron Rune']);
    expect((picked.descriptions as { blocks: { stats: string[] }[] }).blocks.map((block) => block.stats[0])).toEqual(['local_attack_speed_+%']);
  });

  it("picks the implicits of the row of its base's name an item is, not its base's", () => {
    const data: ItemInstanceData = { ...DATA_IN, items: { ...DATA_IN.items, 'Iron Hat': { ...DATA_IN.items['Iron Hat']!, baseVariants: [{ ...base({ implicits: ['Life1'] }), id: 'IronHat2' }] } } };

    expect(Object.keys(instanceData(data, [{ base: 'Iron Hat', baseVariant: 'IronHat2', rarity: 'normal', sockets: [] }]).mods)).toEqual(['Life1']);
  });

  it('picks the mods of their enchantments and the notables they are instilled with', () => {
    const granted = mod([['mod_granted_passive_hash', 0, 0]]);
    const data = { ...DATA_IN, mods: { ...DATA_IN.mods, GrantedPassive: granted }, passives: { 4959: { name: 'Heavy Frost' }, 57190: { name: 'Doomsayer' } } };
    const picked = instanceData(data, [{ base: 'Iron Hat', rarity: 'rare', sockets: [], enchants: [{ id: 'GrantedPassive', values: [57190] }, { id: 'Life1', values: [57190] }, { id: 'Gone', values: [4959] }] }, ITEMS[0]!]);

    expect(Object.keys(picked.mods)).toEqual(expect.arrayContaining(['GrantedPassive', 'Life1']));
    expect(picked.passives).toEqual({ 57190: { name: 'Doomsayer' } });
    expect(instanceData(DATA_IN, ITEMS)).not.toHaveProperty('passives');

    // An app may keep the descriptions apart.
    const { descriptions, ...apart } = data;

    expect(descriptions).toBeDefined();
    expect(instanceData(apart, [{ base: 'Iron Hat', rarity: 'rare', sockets: [], enchants: [{ id: 'GrantedPassive', values: [57190] }] }]).passives).toEqual({ 57190: { name: 'Doomsayer' } });
  });

  it('picks the kinds of quality the items name, where the data has them', () => {
    const kind = (name: string) => ({ name, itemClasses: ['Helmet'], tags: ['mana'], implicits: true, explicits: true });
    const data = { ...DATA_IN, qualityTypes: { Mana: kind('Mana'), Life: kind('Life') } };

    expect(instanceData(data, [{ ...ITEMS[0]!, quality: 20, qualityType: 'Mana' }, ITEMS[1]!]).qualityTypes).toEqual({ Mana: kind('Mana') });
    expect(instanceData(DATA_IN, ITEMS)).not.toHaveProperty('qualityTypes');
  });

  it('gives each item the tooltip the whole data gives it, the advanced one too', () => {
    const picked = instanceData(DATA_IN, ITEMS);

    for (const instance of ITEMS) {
      const whole = itemInstanceInput(DATA_IN, instance)!;
      const part = itemInstanceInput(picked, instance)!;

      expect(buildTooltip({ ...part, advanced: true }, DATA)).toEqual(buildTooltip({ ...whole, advanced: true }, DATA));
    }
  });

  it("picks the definitions of the items' uniques, none where the data has none of them", () => {
    const uniques = [
      { unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [] },
      { unique: 'Elsewhere', base: 'Iron Hat', explicits: [] },
    ];
    const crown: ItemInstance = { base: 'Iron Hat', rarity: 'unique', unique: 'Crown of Eyes', sockets: [] };

    expect(instanceData({ ...DATA_IN, uniques }, [crown]).uniques).toEqual([uniques[0]]);
    expect(instanceData({ ...DATA_IN, uniques: [uniques[1]!] }, [crown])).not.toHaveProperty('uniques');
  });

  it("picks the gems the skill lines of the items' uniques name, where the data has gems", () => {
    const uniques = [
      { unique: 'Crown of Eyes', base: 'Iron Hat', implicits: [{ skill: 'SkillGemManaDrain' }], explicits: [{ skill: 'SkillGemNone' }, { text: 'Sees all' }] },
      { unique: 'Elsewhere', base: 'Iron Hat', explicits: [{ skill: 'SkillGemOther' }] },
    ];
    const gem = { name: 'Gem', icon: null, maxLevel: 20 };
    const gems = { SkillGemManaDrain: gem, SkillGemOther: gem };
    const crown: ItemInstance = { base: 'Iron Hat', rarity: 'unique', unique: 'Crown of Eyes', sockets: [] };

    expect(instanceData({ ...DATA_IN, uniques, gems }, [crown]).gems).toEqual({ SkillGemManaDrain: gem });
    expect(instanceData({ ...DATA_IN, uniques: [{ unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [] }], gems }, [crown]).gems).toEqual({});
    expect(instanceData({ ...DATA_IN, gems }, [crown]).gems).toEqual({});
    expect(instanceData({ ...DATA_IN, uniques }, [crown])).not.toHaveProperty('gems');
  });

  it('takes the ladders where the data has them, and leaves out what it lacks', () => {
    const ladders = { Life1: DATA_IN.mods['Life1']!, Life3: DATA_IN.mods['Life3']! } as NonNullable<ItemInstanceData['modLadders']>;
    const { descriptions, ...rest } = DATA_IN;
    const picked = instanceData({ ...rest, modLadders: ladders }, [
      { base: 'Iron Hat', rarity: 'magic', sockets: ['Nothing'], explicits: [{ id: 'Life2', values: [20] }, { id: 'Gone', values: [1] }] },
      { base: 'Nowhere', rarity: 'normal', sockets: [] },
    ]);

    expect(Object.keys(picked.modLadders!)).toEqual(['Life1', 'Life3']);
    expect(picked).not.toHaveProperty('bones');
    expect(instanceData({ ...rest, bones: [{ itemClasses: ['Ring'], tag: null }] }, ITEMS).bones).toHaveLength(1);
    expect(Object.keys(picked.mods)).toEqual(['HatPhys', 'Life2']);
    expect(picked.augments).toEqual({});
    expect(descriptions).toBeDefined();
    expect(picked.descriptions).toBeUndefined();
    // Without ladders, the mods with what a tier reads, as the tooltip takes them: one with no spawn weights is none.
    const { modLadders, ...plain } = DATA_IN;
    const noWeights = { ...plain, mods: { ...plain.mods, Life4: mod([['base_maximum_life', 40, 45]], { domain: 'Item', group: 'Life', tier: 4, level: 30 }) } };

    expect(modLadders).toBeUndefined();
    expect(Object.keys(instanceData(noWeights, ITEMS).modLadders!)).toEqual(['Life1', 'Life2', 'Life3']);
    // Items of no mods with a group: no ladders.
    expect(instanceData(DATA_IN, [{ base: 'Leather Cap', rarity: 'normal', sockets: [] }]).modLadders).toBeUndefined();
  });
});
