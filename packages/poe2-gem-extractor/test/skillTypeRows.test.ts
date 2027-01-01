/** The skill types of a skill and the rule of a support, read from the tables. */

import type { SkillTypes } from '@poe2-toolkit/gem-core';
import { describe, expect, it } from 'vitest';

import { createSkillTypes } from '../src/skillTypeRows';

const skill = (types: string[]): SkillTypes => ({ types, minionTypes: [], cannotBeSupported: false });

describe('createSkillTypes', () => {
  const { skillTypes, supportRule } = createSkillTypes([{ Id: 'Spell' }, {}]);

  it('gives a missing row neither types nor a rule', () => {
    expect([skillTypes(undefined, undefined), supportRule(undefined)]).toEqual([null, null]);
  });

  it('gives a skill with no active skill row no types, and keeps a type with no id in its place', () => {
    expect(skillTypes({}, undefined)).toEqual(skill([]));
    expect(skillTypes({}, { ActiveSkillTypes: [0, 1, 9] })).toEqual(skill(['Spell', '#1', '#9']));
    // Kept, the operator still pairs the values it was written for, and the rule never empties into "any skill".
    expect(supportRule({ IsSupport: true, AllowedActiveSkillTypes: [1, 0, 1] })?.requires).toEqual(['#1', 'Spell', '#1']);
  });
});
