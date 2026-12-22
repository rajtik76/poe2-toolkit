/** All of a character's skills together: the limits its supports share, and the capacity they take. */

import { SUPPORT_ATTRIBUTE_POINTS } from '@poe2-toolkit/gem-extractor/support-requirement';

import { gemOf, supportProblem } from './skills.js';
import type { CapacityUse, CoreGem, GemCoreData, SkillInstance, SupportCapacity, SupportCharacter, SupportProblem } from './types.js';

/** A Kalguuran support is one crafted from Remnants: no other column of the game's says so. */
const isKalguuran = (gem: CoreGem): boolean => gem.supportRule !== null && gem.origins.includes('remnant');

/** Every support socketed in the skills, one entry a socket; `except` leaves one socket out. A key the data lacks is left out. */
function socketed(data: GemCoreData, skills: readonly SkillInstance[], except?: { skill: number; index: number }): { key: string; gem: CoreGem }[] {
  return skills.flatMap((skill, at) =>
    skill.supports.flatMap((key, index) => {
      const gem = key === null || (at === except?.skill && index === except.index) ? undefined : gemOf(data, key);

      return gem === undefined ? [] : [{ key: key!, gem }];
    }),
  );
}

/** How many Kalguuran supports a character of the level may socket. */
export function kalguuranLimit(data: Pick<GemCoreData, 'kalguuranSupportLimits'>, level: number): number {
  return Math.max(0, ...data.kalguuranSupportLimits.filter((limit) => limit.level <= level).map((limit) => limit.count));
}

/**
 * Why the support does not go in the socket at `index` of the character's skill at `skill`, or `null` when it does: what
 * {@link supportProblem} says of the skill alone, then the character's own limits, the copies of a lineage support and
 * the number of Kalguuran supports. Too little of an attribute is no such problem: an attribute may drop under what is
 * socketed, so {@link supportCapacity} says it is over.
 */
export function characterSupportProblem(
  data: GemCoreData,
  character: Pick<SupportCharacter, 'level' | 'lineageLimit'>,
  skills: readonly SkillInstance[],
  skill: number,
  index: number,
  support: string,
): SupportProblem | null {
  const target = skills[skill];

  if (target === undefined) {
    return 'unknown';
  }

  const problem = supportProblem(data, target, index, support);

  if (problem !== null) {
    return problem;
  }

  // In the data: supportProblem found it.
  const gem = gemOf(data, support)!;
  const rest = socketed(data, skills, { skill, index });

  if (gem.lineage && rest.filter((other) => other.key === support).length >= (character.lineageLimit ?? 1)) {
    return 'lineage';
  }

  return isKalguuran(gem) && rest.filter((other) => isKalguuran(other.gem)).length >= kalguuranLimit(data, character.level) ? 'kalguuran' : null;
}

function capacityUse(used: number, limit: number): CapacityUse {
  return { used, limit, over: used > limit };
}

/**
 * The skills window's "Support Gem Capacity" line, "Str (4/4), Dex (0/9), Int (4/8)": how many supports of each attribute
 * are in all the skills together, of how many the character's attribute allows, one per 5 points
 * (`SUPPORT_ATTRIBUTE_POINTS`), and the Kalguuran supports, of their own limit.
 */
export function supportCapacity(data: GemCoreData, character: Pick<SupportCharacter, 'level' | 'attributes'>, skills: readonly SkillInstance[]): SupportCapacity {
  const gems = socketed(data, skills).map(({ gem }) => gem);
  const count = (attribute: 'str' | 'dex' | 'int') => {
    const points = gems.reduce((sum, gem) => sum + (gem.supportRequirement?.[attribute] ?? 0), 0);

    return capacityUse(points / SUPPORT_ATTRIBUTE_POINTS, Math.floor(character.attributes[attribute] / SUPPORT_ATTRIBUTE_POINTS));
  };

  return {
    str: count('str'),
    dex: count('dex'),
    int: count('int'),
    kalguuran: capacityUse(gems.filter(isKalguuran).length, kalguuranLimit(data, character.level)),
  };
}
