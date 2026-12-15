import { describe, expect, it } from 'vitest';

import { createGemOrigins, GEM_ORIGINS } from '../src/origins';
import type { GemOriginTables } from '../src/origins';

const empty: GemOriginTables = {
  SkillGems: [], SupportGems: [], PassiveSkills: [], ModGrantedSkills: [], ItemInherentSkills: [], CharacterMeleeSkills: [], Expedition2Recipes: [],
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
      ],
      SupportGems: [{ SkillGem: 2, IsLineage: true }, { SkillGem: 3, IsLineage: false }, { IsLineage: true }],
      PassiveSkills: [{ GrantedSkill: 2 }, { GrantedSkill: null }, {}],
      ModGrantedSkills: [{ Mod: 5, Skill: 3 }, { Mod: 6, Skill: null }],
      ItemInherentSkills: [{ BaseItemType: 7, SkillsGranted: [3, 1] }, { BaseItemType: 8 }],
      CharacterMeleeSkills: [{ SkillGems: [3] }, { SkillGems: [] }],
      // A reward that is no gem, and none at all.
      Expedition2Recipes: [{ Reward: 10 }, { Reward: 99 }, { Reward: null }, {}],
    });

    expect(GEM_ORIGINS).toEqual(['uncut', 'lineage', 'passive', 'itemMod', 'itemBase', 'weapon', 'remnant', 'fromGem']);
    expect(originsOf(0)).toEqual(['uncut', 'remnant']);
    expect(originsOf(1)).toEqual(['itemBase', 'fromGem']);
    expect(originsOf(2)).toEqual(['lineage', 'passive']);
    expect(originsOf(3)).toEqual(['itemMod', 'itemBase', 'weapon']);
  });

  it('gives no way for a gem no table reaches: one the game no longer gives', () => {
    expect(createGemOrigins({ ...empty, SkillGems: [{ BaseItemType: 1, CraftingTypes: [], BaseSkillGem: null }] })(0)).toEqual([]);
  });

  it('refuses a table decoded without a column a route reads, which would read as no route', () => {
    expect(() => createGemOrigins({ ...empty, SkillGems: [{ BaseItemType: 1, BaseSkillGem: null }] })).toThrow(
      "SkillGems was decoded without CraftingTypes: decode the columns gem-extractor's README lists",
    );
    expect(() => createGemOrigins({ ...empty, Expedition2Recipes: [{}] })).toThrow('Expedition2Recipes was decoded without Reward');
  });
});
