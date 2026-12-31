/** A skill gem's skill as an item names it, from an in-memory source. */

import { describe, expect, it } from 'vitest';

import { gemNameWithoutSlots, GEM_SKILL_COLUMNS, gemProgressions, gemSkills } from '../../src/index';
import type { GgpkSource, TableRow } from '../../src/index';

const TABLES: Record<string, TableRow[]> = {
  BaseItemTypes: [{ Id: 'Metadata/Items/Gems/SkillGemSkeletalWarrior' }, { Id: 'Metadata/Items/Gems/SkillGemNoIcon' }, {}],
  SkillGems: [
    { BaseItemType: 0, GemEffects: [0], ItemExperienceType: 7 },
    // No icon, no level progression.
    { BaseItemType: 1, GemEffects: [1], ItemExperienceType: null },
    // No gem item.
    { BaseItemType: null, GemEffects: [0] },
    { BaseItemType: 2, GemEffects: [0] },
    // No effect, an effect without a granted effect, a granted effect without an active skill, a nameless skill.
    { BaseItemType: 0, GemEffects: [] },
    { BaseItemType: 0, GemEffects: [2] },
    { BaseItemType: 0, GemEffects: [3] },
    { BaseItemType: 0, GemEffects: [4] },
    // One fixed level.
    { BaseItemType: 0, GemEffects: [0], ItemExperienceType: 46 },
  ],
  GemEffects: [{ GrantedEffect: 0 }, { GrantedEffect: 1 }, { GrantedEffect: null }, { GrantedEffect: 2 }, { GrantedEffect: 3 }],
  GrantedEffects: [{ ActiveSkill: 0 }, { ActiveSkill: 1 }, { ActiveSkill: null }, { ActiveSkill: 2 }],
  ActiveSkills: [
    { DisplayedName: 'Skeletal Warrior Minion', Icon_DDSFile: 'Art/Skeleton.dds' },
    { DisplayedName: 'No Icon', Icon_DDSFile: '' },
    { DisplayedName: '' },
  ],
  ItemExperiencePerLevel: [
    { ItemExperienceType: 7, ItemCurrentLevel: 2 },
    { ItemExperienceType: 7, ItemCurrentLevel: 1 },
    { ItemExperienceType: 7, ItemCurrentLevel: 3 },
    { ItemExperienceType: null },
    { ItemExperienceType: 46, ItemCurrentLevel: 20 },
  ],
};

const source: GgpkSource = {
  table: async (name) => TABLES[name] ?? [],
  file: async () => null,
};

describe('gemSkills', () => {
  it('names a gem by its active skill, with its icon and its levels', async () => {
    const skillOf = await gemSkills(source);

    expect(skillOf(0)).toEqual({ gem: 'Metadata/Items/Gems/SkillGemSkeletalWarrior', name: 'Skeletal Warrior Minion', icon: 'Art/Skeleton.dds', maxLevel: 3 });
    // No icon is null; a gem without levels has one.
    expect(skillOf(1)).toEqual({ gem: 'Metadata/Items/Gems/SkillGemNoIcon', name: 'No Icon', icon: null, maxLevel: 1 });
  });

  it('gives a skill of one fixed level that level, not the count of its rows', async () => {
    expect((await gemSkills(source))(8)).toMatchObject({ minLevel: 20, maxLevel: 20 });
  });

  it('refuses rows decoded without the level', () => {
    expect(() => gemProgressions([{ ItemExperienceType: 7 }])).toThrow('without ItemCurrentLevel');
  });

  it('has nothing for a row without a gem item or a named active skill', async () => {
    const skillOf = await gemSkills(source);

    expect([2, 3, 4, 5, 6, 7, 99].map(skillOf)).toEqual([null, null, null, null, null, null, null]);
  });

  it('lists the columns it reads, each table once', () => {
    const names = GEM_SKILL_COLUMNS.map(({ name }) => name);

    expect(new Set(names).size).toBe(names.length);
    expect(names.sort()).toEqual(Object.keys(TABLES).sort());
  });
});

describe('gemNameWithoutSlots', () => {
  it('leaves out what the game fills in for each gem', () => {
    expect(['Spectre: {0}', 'Companion: {0} ', 'Ice Nova'].map(gemNameWithoutSlots)).toEqual(['Spectre', 'Companion', 'Ice Nova']);
  });
});
