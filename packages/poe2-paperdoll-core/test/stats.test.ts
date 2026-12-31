import type { CoreBase, ItemInstance } from '@poe2-toolkit/item-core';
import { statTotals } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { characterAttributes, characterResistances, equipmentStats } from '../src/index';
import type { DollItem, EquipmentStatsData } from '../src/index';

const base = (inventoryType: string, itemClass: string): DollItem & CoreBase => ({
  name: 'Base', inventoryType, itemClass, classFlags: inventoryType === 'Weapon' ? ['ONE_HAND', 'WEAPON'] : ['ARMOUR'], width: 1, height: 1, icon: null, implicits: [], maxSockets: 1, maxQuality: 20,
});
const RUNE = {
  slotClasses: { Armour: [] },
  slotFlags: { Armour: 'ARMOUR' },
  effectStats: [{ slot: 'Armour', stats: [{ stat: 'additional_strength', value: 6 }] }],
  canSocketInMartialArtistSlots: true,
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
};
const DATA: EquipmentStatsData = {
  layout: {
    slots: [
      { id: 'Helm1', inventoryType: 'Helm' },
      { id: 'Weapon1', inventoryType: 'Weapon', weaponSet: 1 },
      { id: 'Weapon2', inventoryType: 'Weapon', weaponSet: 2 },
    ],
    tattoos: { sockets: [{ itemClass: 'Helmet' }, { itemClass: 'Boots' }] },
  },
  items: { Hat: base('Helm', 'Helmet'), Mace: base('Weapon', 'One Hand Mace') },
  mods: { Strength: { rolls: [{ stat: 'additional_strength', min: 5, max: 8 }] } },
  augments: { Rune: RUNE },
};

const item = (name: string, value: number, sockets: string[] = []): ItemInstance => ({ base: name, rarity: 'rare', sockets, explicits: [{ id: 'Strength', values: [value] }] });
const from = (value: number) => ({ stat: 'additional_strength', value });

describe('equipmentStats', () => {
  const equipment = { Helm1: item('Hat', 5, ['Rune']), Weapon1: item('Mace', 7), Weapon2: item('Mace', 8) };

  it('gives what each item worn does, with its slot, those of the weapon set held alone', () => {
    const explicit = { kind: 'explicit', id: 'Strength', index: 0 };

    expect(equipmentStats(DATA, equipment)).toEqual([
      { ...from(5), source: { kind: 'item', slot: 'Helm1', source: explicit } },
      { ...from(6), source: { kind: 'item', slot: 'Helm1', source: { kind: 'augment', id: 'Rune', socket: 0 } } },
      { ...from(7), source: { kind: 'item', slot: 'Weapon1', source: explicit } },
    ]);
    expect(statTotals(equipmentStats(DATA, equipment, { weaponSet: 2 }))).toEqual({ additional_strength: 19 });
  });

  it('gives nothing of an item its slot does not take', () => {
    expect(equipmentStats(DATA, { Helm1: item('Mace', 7) })).toEqual([]);
  });

  it('gives the runes on the body only to a character that has the sockets', () => {
    const tattooedRunes = [null, 'Rune'];

    expect(equipmentStats(DATA, {}, { tattooedRunes, tattoos: true })).toEqual([{ ...from(6), source: { kind: 'tattoo', socket: 1, name: 'Rune' } }]);
    expect(equipmentStats(DATA, {}, { tattooedRunes })).toEqual([]);
  });
});

describe('characterAttributes', () => {
  const BASE = { str: 7, dex: 7, int: 15 };
  const stat = (name: string, value: number, source = name) => ({ stat: name, value, source });

  it('adds up what gives each attribute, of the tree and of items, one stat to each attribute it names', () => {
    const both = stat('additional_strength_and_dexterity', 10);
    const all = stat('base_all_attributes', 3);
    const { attributes, breakdown, notApplied } = characterAttributes(BASE, [stat('base_strength', 5), both, all, stat('mana', 99)]);

    expect(attributes).toEqual({ str: 25, dex: 20, int: 18 });
    expect(breakdown.dex).toEqual({ value: 20, base: 7, flat: [both, all], increased: [] });
    expect(notApplied).toEqual([]);
  });

  it("raises an attribute, the class's own with it, by the sum of what increases it, to the nearest whole number", () => {
    const { attributes, breakdown } = characterAttributes(BASE, [stat('strength_+%', 10), stat('all_attributes_+%', 5), stat('dexterity_and_intelligence_+%', 8)]);

    // 7 by 15%: 8.05; 7 by 13%: 7.91; 15 by 13%: 16.95.
    expect(attributes).toEqual({ str: 8, dex: 8, int: 17 });
    expect(breakdown.str.increased.map(({ value }) => value)).toEqual([10, 5]);
  });

  it('never gives less than none', () => {
    expect(characterAttributes(BASE, [stat('additional_all_attributes', -10)]).attributes).toEqual({ str: 0, dex: 0, int: 5 });
  });

  it('gives back the stats that change the attributes and are not counted', () => {
    const less = stat('gemling_all_attributes_+%_final', -20);

    expect(characterAttributes(BASE, [less])).toMatchObject({ attributes: BASE, notApplied: [less] });
  });

  it('gives back a ring that reflects or disables the other one', () => {
    const rings = [stat('local_ring_duplicate_other_ring', 1), stat('local_ring_disable_other_ring', 1)];

    expect(characterAttributes(BASE, rings).notApplied).toEqual(rings);
    expect(characterResistances(rings).notApplied).toEqual(rings);
  });

  it("gives back an attribute of the passives in a jewel's radius, not counted, and no other stat of theirs", () => {
    const strength = { ...stat('strength_+%', 3), radiusPassives: 'notable' as const };
    const flat = { ...stat('base_strength', 5), radiusPassives: 'small' as const };
    const life = { ...stat('life', 5), radiusPassives: 'small' as const };

    expect(characterAttributes(BASE, [strength, flat, life])).toMatchObject({ attributes: BASE, notApplied: [strength, flat] });
  });
});

describe('characterResistances', () => {
  const stat = (name: string, value: number) => ({ stat: name, value, source: name });
  const values = (stats: ReturnType<typeof stat>[], areaPenalty?: number) => {
    const { fire, cold, lightning, chaos } = characterResistances(stats, areaPenalty === undefined ? {} : { areaPenalty }).resistances;

    return [fire, cold, lightning, chaos].map(({ value, uncapped, maximum }) => [value, uncapped, maximum]);
  };

  it('adds up what gives each resistance, one stat to each it names, with its sources', () => {
    const [fire, all, both, chaos] = [stat('base_fire_damage_resistance_%', 30), stat('base_resist_all_elements_%', 10), stat('cold_and_chaos_damage_resistance_%', 15), stat('base_chaos_damage_resistance_%', -5)];
    const { resistances, notApplied } = characterResistances([fire, all, both, chaos, stat('mana', 99)]);

    expect(values([fire, all, both, chaos])).toEqual([[40, 40, 75], [25, 25, 75], [10, 10, 75], [10, 10, 75]]);
    expect(resistances.cold).toEqual({ value: 25, uncapped: 25, maximum: 75, areaPenalty: 0, added: [all, both], addedToMaximum: [] });
    expect(notApplied).toEqual([]);
  });

  it('holds a resistance at its maximum, 75 with what adds to it and never over 90, and says what it is without one', () => {
    const stats = [stat('base_resist_all_elements_%', 100), stat('base_maximum_fire_damage_resistance_%', 3), stat('additional_maximum_all_elemental_resistances_%', 1), stat('additional_maximum_all_resistances_%', 1)];

    expect(values(stats)).toEqual([[80, 100, 80], [77, 100, 77], [77, 100, 77], [0, 0, 76]]);
    expect(values([...stats, stat('base_maximum_cold_damage_resistance_%', 20)])[1]).toEqual([90, 100, 90]);
  });

  it("takes the area's penalty off the elemental ones, but one it does not affect", () => {
    const stats = [stat('base_resist_all_elements_%', 30), stat('base_chaos_damage_resistance_%', 30), stat('cold_resist_unaffected_by_area_penalties', 1)];

    expect(values(stats, 40)).toEqual([[-10, -10, 75], [30, 30, 75], [-10, -10, 75], [30, 30, 75]]);
    expect(characterResistances(stats, { areaPenalty: 40 }).resistances).toMatchObject({ fire: { areaPenalty: 40 }, cold: { areaPenalty: 0 }, chaos: { areaPenalty: 0 } });
    expect(() => characterResistances(stats, { areaPenalty: -40 })).toThrow('40 and not -40');
  });

  it("gives back what changes them and is not counted: a rule of its own, what changes other parts, a value for the passives in a jewel's radius", () => {
    const doubled = stat('chaos_damage_resistance_is_doubled', 1);
    const rings = stat('equipped_rings_effect_of_bonuses_+%', 40);
    const radius = { ...stat('base_fire_damage_resistance_%', 5), radiusPassives: 'small' as const };
    const maximum = { ...radius, stat: 'base_maximum_fire_damage_resistance_%' };
    const life = { ...radius, stat: 'life' };
    const { resistances, notApplied } = characterResistances([doubled, rings, radius, maximum, life, stat('gemling_all_attributes_+%_final', -20)]);

    expect(notApplied).toEqual([doubled, rings, radius, maximum]);
    expect(resistances.fire).toMatchObject({ uncapped: 0, maximum: 75 });
  });

  it('gives back a stat whose value names what it grants, and one that needs an active totem', () => {
    const stats = [stat('unique_jewel_conquerors_demand_greater_affinity_selection', 1), stat('local_unique_mages_legacy_1', 9), stat('chaos_damage_resistance_%_while_totem_active', 10)];

    expect(characterResistances(stats).notApplied).toEqual(stats);
  });
});
