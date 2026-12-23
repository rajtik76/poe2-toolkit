/** The skill a node grants (`grantedSkill`), through normalisation and on the node a build shows. */

import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import { shownNode } from '../src/index.js';

const place = { group: 1, orbit: 0, orbitIndex: 0 };
const RAW = {
  tree: '1_0',
  classes: [{ name: 'Witch', base_str: 7, base_dex: 7, base_int: 15, ascendancies: [], overridePairs: { 3: 30, 4: 31 } }],
  groups: { 1: { x: 0, y: 0, orbits: [0], nodes: ['1', '2', '3', '4', '9'] } },
  nodes: {
    1: { skill: 1, name: 'Blood Barbs', stats: ['Grants Skill: Exsanguinate'], grantedSkill: 'SkillGemExsanguinate', ...place },
    2: {
      skill: 2, name: 'Covenant', ...place, isMultipleChoiceVariant: true,
      variantEffects: [{ effect: 20, stats: ['A'], grantedSkill: 'FromVariant' }, { effect: 21, stats: ['B'], grantedSkill: 'FromVariant' }, { effect: 22, stats: ['C'] }],
    },
    3: { skill: 3, name: 'Base', grantedSkill: 'SkillGemBase', ...place },
    4: { skill: 4, name: 'Plain', ...place },
    9: { skill: 9, name: 'WITCH', classStartIndex: [0], ...place },
    30: { skill: 30, name: 'Swapped' },
    31: { skill: 31, name: 'Swapped', grantedSkill: 'SkillGemSwapped' },
  },
  skillOverrides: { 21: { skill: 21, name: 'B', stats: ['B'], grantedSkill: 'FromOverride' } },
  min_x: 0, min_y: 0, max_x: 0, max_y: 0,
} as unknown as GggTreeJson;

describe('grantedSkill', () => {
  const tree = normalizeGggTree(RAW, '1.0');

  it("is on the node and on each variant pick, its override's first, and absent where nothing is granted", () => {
    expect(tree.nodes[1]?.grantedSkill).toBe('SkillGemExsanguinate');
    expect(tree.nodes[2]?.options?.map((option) => option.grantedSkill)).toEqual(['FromVariant', 'FromOverride', undefined]);
    expect(tree.nodes[2]).not.toHaveProperty('grantedSkill');
    expect(tree.nodes[2]?.options?.[2]).not.toHaveProperty('grantedSkill');
  });

  it("follows the pick and the class's override on the node a build shows", () => {
    expect(shownNode(tree, 2, { allocated: [2], variantChoices: { 2: 21 } })?.grantedSkill).toBe('FromOverride');
    expect(shownNode(tree, 3, { classId: 0, allocated: [] })?.grantedSkill).toBeUndefined();
    expect(shownNode(tree, 4, { classId: 0, allocated: [] })?.grantedSkill).toBe('SkillGemSwapped');
  });
});
