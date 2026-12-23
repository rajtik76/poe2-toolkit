/** The skills the ascendancies' nodes grant, and those a build has. */

import { describe, expect, it } from 'vitest';
import { ascendancySkills, buildAscendancySkills } from '../src/index.js';
import type { NodeOption, TreeData, TreeNode } from '../src/index.js';

const node = (skill: number, extra: Partial<TreeNode>): TreeNode => ({
  skill, group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: `Node ${skill}`, icon: '', stats: [], ...extra,
});
const option = (id: number, grantedSkill?: string): NodeOption => ({ id, name: `Pick ${id}`, icon: '', stats: [], ...(grantedSkill !== undefined && { grantedSkill }) });

const data = {
  nodes: Object.fromEntries([
    node(1, { ascendancyName: 'Lich', isFreeAllocate: true, grantedSkill: 'Free' }),
    node(2, { ascendancyName: 'Lich', grantedSkill: 'Base' }),
    node(3, { ascendancyName: 'Lich' }),
    // The node's own skill gives way to its picks'.
    node(4, { ascendancyName: 'Lich', isMultipleChoiceVariant: true, grantedSkill: 'Own', options: [option(40, 'First'), option(41), option(42, 'Free')] }),
    node(5, { ascendancyName: 'Lich', isMultipleChoiceVariant: true, options: [option(50), option(51)] }),
    node(6, { ascendancyName: 'Titan', grantedSkill: 'Slam' }),
    // Off the tree: what the Abyssal Lich shows for 2.
    node(20, { grantedSkill: 'Swapped' }),
  ].map((each) => [each.skill, each])),
  classes: [
    { id: 1, name: 'Witch', ascendancies: [{ id: 'Lich' }, { id: 'Abyssal Lich', replaces: 'Lich', overridePairs: { 2: 20 } }] },
    { id: 6, name: 'Warrior', ascendancies: [{ id: 'Titan' }] },
  ],
} as unknown as TreeData;

const SKILLS = ascendancySkills(data);

describe('ascendancySkills', () => {
  it("lists each ascendancy's nodes that grant a skill, a replacing one's with its overrides", () => {
    const options = [{ id: 40, gem: 'First' }, { id: 41, gem: null }, { id: 42, gem: 'Free' }];

    expect(SKILLS).toEqual([
      { node: 1, ascendancy: 'Lich', free: true, gem: 'Free' },
      { node: 2, ascendancy: 'Lich', gem: 'Base' },
      { node: 4, ascendancy: 'Lich', options },
      { node: 1, ascendancy: 'Abyssal Lich', free: true, gem: 'Free' },
      { node: 2, ascendancy: 'Abyssal Lich', gem: 'Swapped' },
      { node: 4, ascendancy: 'Abyssal Lich', options },
      { node: 6, ascendancy: 'Titan', gem: 'Slam' },
    ]);
    // As tree-extractor's file has it.
    expect(JSON.parse(JSON.stringify(SKILLS))).toEqual(SKILLS);
  });
});

describe('buildAscendancySkills', () => {
  const of = (ascendId: string | undefined, allocated: number[], variantChoices?: Record<number, number>) =>
    buildAscendancySkills(SKILLS, { allocated, ...(ascendId !== undefined && { ascendId }), ...(variantChoices && { variantChoices }) });

  it('has the free ones once the ascendancy is chosen, the others once allocated', () => {
    expect(of(undefined, [1, 2])).toEqual([]);
    expect(of('Lich', [])).toEqual(['Free']);
    expect(of('Lich', [1, 2, 6])).toEqual(['Free', 'Base']);
    expect(of('Abyssal Lich', [2])).toEqual(['Free', 'Swapped']);
  });

  it("follows a variant node's pick, else its first option, and names a skill once", () => {
    expect(of('Lich', [4])).toEqual(['Free', 'First']);
    // A pick the node does not have counts as none.
    expect(of('Lich', [4], { 4: 99 })).toEqual(['Free', 'First']);
    expect(of('Lich', [4], { 4: 41 })).toEqual(['Free']);
    expect(of('Lich', [4], { 4: 42 })).toEqual(['Free']);
  });
});
