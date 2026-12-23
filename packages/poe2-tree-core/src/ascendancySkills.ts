/**
 * The skills the ascendancies' nodes grant, as a small list: what a planner's skill list needs of the tree, without the
 * rest of it. tree-extractor writes it as `ascendancy-skills.json`; with the tree loaded, `ascendancySkills` gives the same.
 */

import { ascendancyNodeOwner } from './passives/ascendancy.js';
import { classOverrideNode } from './passives/shownNode.js';
import type { BuildAllocation, TreeData } from './types.js';

/** A variant node's pick, and the skill it grants: `null` for one that grants none. */
export interface AscendancySkillOption {
  /** The pick's skill id, as {@link BuildAllocation.variantChoices} stores it. */
  id: number;
  gem: string | null;
}

/** A node of an ascendancy that grants a skill: its `gem`, or that of each of its `options`. */
export type AscendancySkill = {
  /** The node, as {@link BuildAllocation.allocated} has it: for an ascendancy that replaces another, the base node. */
  node: number;
  /** The build's ascendancy key, `AscendancyDef.id`: "Blood Mage". */
  ascendancy: string;
  /** Costs no point: the ascendancy has it from the start (`TreeNode.isFreeAllocate`). */
  free?: true;
} & (
  | {
    /** The skill's gem, by its key in gem-extractor's data. */
    gem: string;
  }
  | {
    /** A variant node's picks, in game order: an allocated node without a pick has the first. */
    options: AscendancySkillOption[];
  }
);

/** Every node that grants a skill, by ascendancy in the data's order. Empty for data without `grantedSkill` (GGG's export). */
export function ascendancySkills(data: TreeData): AscendancySkill[] {
  return data.classes.flatMap((cls) => cls.ascendancies.flatMap((asc) => {
    const owner = ascendancyNodeOwner(data, asc.id);

    return Object.values(data.nodes).filter((node) => node.ascendancyName === owner).flatMap((node): AscendancySkill[] => {
      const place = { node: node.skill, ascendancy: asc.id, ...(node.isFreeAllocate ? { free: true as const } : {}) };

      // An allocated variant node always shows a pick, so what the node itself grants never counts.
      if (node.isMultipleChoiceVariant && node.options?.length) {
        const options = node.options.map((option) => ({ id: option.id, gem: option.grantedSkill ?? null }));

        return options.some(({ gem }) => gem !== null) ? [{ ...place, options }] : [];
      }

      const gem = classOverrideNode(data, cls.id, node, asc.id).grantedSkill;

      return gem === undefined ? [] : [{ ...place, gem }];
    });
  }));
}

/**
 * The gems of the skills a build's ascendancy grants, each once, in the list's order: those of its free nodes as soon as it
 * is chosen, the others once their node is allocated, a variant node's by its pick, else its first option.
 */
export function buildAscendancySkills(
  skills: readonly AscendancySkill[],
  { ascendId, allocated, variantChoices }: Pick<BuildAllocation, 'ascendId' | 'allocated' | 'variantChoices'>,
): string[] {
  const taken = new Set(allocated);
  const gems = skills.filter((skill) => skill.ascendancy === ascendId && (skill.free || taken.has(skill.node))).flatMap((skill) => {
    if ('gem' in skill) {
      return [skill.gem];
    }

    // The list has no variant node without options.
    const pick = skill.options.find(({ id }) => id === variantChoices?.[skill.node]) ?? skill.options[0]!;

    return pick.gem === null ? [] : [pick.gem];
  });

  return [...new Set(gems)];
}
