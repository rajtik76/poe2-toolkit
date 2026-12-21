/** A skill gem's skill as an item names it, from an in-memory source. */

import { describe, expect, it } from 'vitest';

import { GEM_SKILL_COLUMNS, gemSkills } from '../../src/index';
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
  ],
  GemEffects: [{ GrantedEffect: 0 }, { GrantedEffect: 1 }, { GrantedEffect: null }, { GrantedEffect: 2 }, { GrantedEffect: 3 }],
  GrantedEffects: [{ ActiveSkill: 0 }, { ActiveSkill: 1 }, { ActiveSkill: null }, { ActiveSkill: 2 }],
  ActiveSkills: [
    { DisplayedName: 'Skeletal Warrior Minion', Icon_DDSFile: 'Art/Skeleton.dds' },
    { DisplayedName: 'No Icon', Icon_DDSFile: '' },
    { DisplayedName: '' },
  ],
  ItemExperiencePerLevel: [{ ItemExperienceType: 7 }, { ItemExperienceType: 7 }, { ItemExperienceType: 7 }, { ItemExperienceType: null }],
};

const source: GgpkSource = {
  table: async (name) => TABLES[name] ?? [],
  file: async () => null,
};

describe('gemSkills', () => {
  it('names a gem by its active skill, with its icon and its levels', async () => {
    const skillOf = await gemSkills(source);

    expect(skillOf(0)).toEqual({ gem: 'SkillGemSkeletalWarrior', name: 'Skeletal Warrior Minion', icon: 'Art/Skeleton.dds', maxLevel: 3 });
    // No icon is null; a gem without levels has one.
    expect(skillOf(1)).toEqual({ gem: 'SkillGemNoIcon', name: 'No Icon', icon: null, maxLevel: 1 });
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
