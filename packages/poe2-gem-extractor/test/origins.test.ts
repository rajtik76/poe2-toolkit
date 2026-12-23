import { describe, expect, it } from 'vitest';

import { createGemAscendancies, createGemOrigins, createWeaponPairs, GEM_ORIGINS } from '../src/origins';
import type { GemOriginTables } from '../src/origins';

const empty: GemOriginTables = {
  SkillGems: [], SupportGems: [], PassiveSkills: [], ModGrantedSkills: [], ItemInherentSkills: [], CharacterSkillDisplayMods: [], CharacterMeleeSkills: [], Expedition2Recipes: [],
};

describe('createGemOrigins', () => {
  it('reads each way to get a gem from its table, in GEM_ORIGINS order', () => {
    const originsOf = createGemOrigins({
      ...empty,
      SkillGems: [
        // 0: cut from an uncut gem, and its base item is a Remnant recipe's reward.
        { BaseItemType: 10, CraftingTypes: [1], BaseSkillGem: null },
        // 1: made from gem 0.
        { BaseItemType: 11, BaseSkillGem: 0 },
        // 2: no crafting, no base item.
        { CraftingTypes: [] },
        { BaseItemType: 12 },
        // 4: an implicit of a base's grants it.
        { BaseItemType: 13 },
      ],
      SupportGems: [{ SkillGem: 2, IsLineage: true }, { SkillGem: 3, IsLineage: false }, { IsLineage: true }],
      PassiveSkills: [{ GrantedSkill: 2 }, { GrantedSkill: null }, {}],
      ModGrantedSkills: [{ Mod: 5, Skill: 3 }, { Mod: 6, Skill: null }],
      ItemInherentSkills: [{ BaseItemType: 7, SkillsGranted: [3, 1] }, { BaseItemType: 8 }],
      CharacterSkillDisplayMods: [{ SkillGem: 4 }, { SkillGem: null }],
      CharacterMeleeSkills: [{ MainHand: 0, OffHand: 0, SkillGems: [3] }, { MainHand: 0, OffHand: 0, SkillGems: [] }],
      // A reward that is no gem, and none at all.
      Expedition2Recipes: [{ Reward: 10 }, { Reward: 99 }, { Reward: null }, {}],
    });

    expect(GEM_ORIGINS).toEqual(['uncut', 'lineage', 'passive', 'itemMod', 'itemBase', 'weapon', 'remnant', 'fromGem']);
    expect(originsOf(0)).toEqual(['uncut', 'remnant']);
    expect(originsOf(1)).toEqual(['itemBase', 'fromGem']);
    expect(originsOf(2)).toEqual(['lineage', 'passive']);
    expect(originsOf(3)).toEqual(['itemMod', 'itemBase', 'weapon']);
    expect(originsOf(4)).toEqual(['itemBase']);
  });

  it('gives no way for a gem no table reaches: one the game no longer gives', () => {
    expect(createGemOrigins({ ...empty, SkillGems: [{ BaseItemType: 1, CraftingTypes: [], BaseSkillGem: null }] })(0)).toEqual([]);
  });

  it('reads a default attack row that lists no gems as a route to none', () => {
    const originsOf = createGemOrigins({
      ...empty,
      SkillGems: [{ BaseItemType: 1, CraftingTypes: [], BaseSkillGem: null }],
      CharacterMeleeSkills: [{ MainHand: 0, OffHand: 0, SkillGems: [0] }, { MainHand: 0, OffHand: 0 }],
    });

    expect(originsOf(0)).toEqual(['weapon']);
  });

  it('refuses a table decoded without a column a route reads, which would read as no route', () => {
    expect(() => createGemOrigins({ ...empty, SkillGems: [{ BaseItemType: 1, BaseSkillGem: null }] })).toThrow(
      "SkillGems was decoded without CraftingTypes: decode the columns gem-extractor's README lists",
    );
    expect(() => createGemOrigins({ ...empty, Expedition2Recipes: [{}] })).toThrow('Expedition2Recipes was decoded without Reward');
  });
});

describe('createGemAscendancies', () => {
  const Ascendancy = [
    { Id: 'Witch2', Name: 'Blood Mage', Disabled: false }, { Id: 'Ranger2', Name: 'Piscator', Disabled: true },
    { Id: 'Templar1', Name: '[DNT-UNUSED] Seaman', Disabled: false }, { Id: 'Shadow1', Name: 'Assassin', Disabled: false }, {},
  ];

  it('gives each released ascendancy that grants the gem once', () => {
    const ascendanciesOf = createGemAscendancies({
      Ascendancy,
      PassiveSkills: [
        { GrantedSkill: 1, Ascendancy: 3 }, { GrantedSkill: 1, Ascendancy: 3 }, { GrantedSkill: 1, Ascendancy: 0 }, { GrantedSkill: 1, Ascendancy: 1 },
        { GrantedSkill: 1, Ascendancy: 2 }, { GrantedSkill: 1, Ascendancy: 4 }, { GrantedSkill: 2, Ascendancy: null }, { GrantedSkill: null, Ascendancy: 0 },
      ],
    });

    expect(ascendanciesOf(1)).toEqual([{ id: 'Shadow1', name: 'Assassin' }, { id: 'Witch2', name: 'Blood Mage' }]);
    expect(ascendanciesOf(2)).toEqual([]);
  });

  it('refuses passives decoded without their ascendancy', () => {
    expect(() => createGemAscendancies({ Ascendancy, PassiveSkills: [{ GrantedSkill: 1 }] })).toThrow('PassiveSkills was decoded without Ascendancy');
  });
});

describe('createWeaponPairs', () => {
  it("gives a default attack its weapon pairs, by item class id, in the table's order", () => {
    const pairsOf = createWeaponPairs({
      WieldableClasses: [{ ItemClass: 0 }, { ItemClass: 1 }, { ItemClass: 2 }, { ItemClass: null }, { ItemClass: 9 }],
      ItemClasses: [{ Id: 'Claw' }, { Id: 'Any' }, { Id: 'Unarmed' }],
      CharacterMeleeSkills: [
        { MainHand: 0, OffHand: 1, SkillGems: [5] },
        { MainHand: 2, OffHand: 0, SkillGems: [5] },
        { MainHand: 0, OffHand: 0, SkillGems: [6] },
        // A class with no row, no item class or no id, and no wieldable class at all: no pair.
        { MainHand: 3, OffHand: 0, SkillGems: [7] },
        { MainHand: 0, OffHand: 4, SkillGems: [7] },
        { MainHand: null, OffHand: 0, SkillGems: [7] },
        { MainHand: 0, OffHand: 99, SkillGems: [7] },
        { MainHand: 0, OffHand: 1 },
      ],
    });

    expect(pairsOf(5)).toEqual([{ mainHand: 'Claw', offHand: 'Any' }, { mainHand: 'Unarmed', offHand: 'Claw' }]);
    expect(pairsOf(6)).toEqual([{ mainHand: 'Claw', offHand: 'Claw' }]);
    expect(pairsOf(7)).toEqual([]);
  });
});
