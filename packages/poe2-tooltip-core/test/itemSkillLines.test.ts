import { describe, expect, it } from 'vitest';

import { buildTooltip, itemSkillLines } from '../src/index.js';
import { DATA, item, mod, byIds } from './fixture.js';
import type { ItemEntriesInput } from './fixture.js';

describe('itemSkillLines', () => {
  const herald = { gem: 'UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: 'Art/Herald.dds', maxLevel: 20 };
  // A unique's mod that writes no line of its own: its skill's line is the only trace of it.
  const mods = { GrantsHerald: mod([], { stats: [], generationType: 'Unique', grantedSkills: [herald] }) };
  const wand = item({ grantedSkills: [{ gem: 'SkillGemChaosbolt', name: 'Chaos Bolt', icon: null, maxLevel: 20 }] });

  it("gives an item's Grants Skill lines outside its tooltip, the lines its tooltip draws", () => {
    const input = byIds({ item: wand, mods, explicits: ['GrantsHerald'] });
    const lines = itemSkillLines(input, DATA);

    expect(lines.map((line) => line.filter((span) => !span.image).map((span) => span.text).join('').trim())).toEqual([
      'Grants Skill: Level (1-20) Chaos Bolt',
      'Grants Skill: Level (1-20) Herald of Ash',
    ]);
    expect(buildTooltip(input, DATA).sections).toContainEqual(lines);
  });

  it('gives none for an item that grants no skill', () => {
    expect(itemSkillLines(byIds({ item: item(), mods: {} }), DATA)).toEqual([]);
  });

  it("names a skill of one fixed level without it, as Adonia's Ego does in the game", () => {
    const power = { name: 'Pinnacle of Power', icon: null, minLevel: 20, maxLevel: 20 };
    const text = (input: ItemEntriesInput) => itemSkillLines(byIds(input), DATA).map((line) => line.map((span) => span.text).join(''));

    expect(text({ item: item(), mods: { Power: mod([], { stats: [], grantedSkills: [{ gem: 'SkillGemPinnacleOfPower', ...power }] }) }, explicits: ['Power'] })).toEqual(['Grants Skill: Pinnacle of Power']);
    expect(text({ item: item(), mods: {}, gems: { SkillGemPinnacleOfPower: power }, grantedSkills: [{ gem: 'SkillGemPinnacleOfPower', level: 20 }] })).toEqual(['Grants Skill: Pinnacle of Power']);
  });

  it('leaves out a mod the data does not have', () => {
    expect(itemSkillLines(byIds({ item: wand, mods: {}, explicits: ['Missing'] }), DATA)).toEqual(itemSkillLines(byIds({ item: wand, mods: {} }), DATA));
  });
});
