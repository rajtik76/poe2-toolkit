/** A skill and the supports in its sockets, by the game's data: which support goes in which socket of one skill. */

import { panelSkill, supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
import type { SupportRule } from '@poe2-toolkit/gem-extractor/skill-types';

import { own } from './own.js';
import type { CoreGem, GemCoreData, SkillInstance, SupportProblem } from './types.js';

/** The gem of a key, a skill's or a support's; `undefined` for one the data does not have. */
export function gemOf(data: Pick<GemCoreData, 'gems'>, key: string): CoreGem | undefined {
  return own(data.gems, key);
}

/** A new skill of a gem, with as many support sockets as the gem has at most, all empty. */
export function newSkill(data: Pick<GemCoreData, 'gems'>, gem: string, level = 1): SkillInstance {
  return { gem, level, supports: Array.from({ length: gemOf(data, gem)?.maxSupportSockets ?? 0 }, () => null) };
}

/** The skill with `count` support sockets, no more than its gem has at most: the first ones kept with what they hold, the new ones empty. */
export function withSupportSockets(data: Pick<GemCoreData, 'gems'>, skill: SkillInstance, count: number): SkillInstance {
  const length = Math.min(Math.max(0, Math.trunc(count)), gemOf(data, skill.gem)?.maxSupportSockets ?? 0);

  return { ...skill, supports: Array.from({ length }, (_, index) => skill.supports[index] ?? null) };
}

/** The keys in the skill's other sockets. */
function others(skill: SkillInstance, index: number): string[] {
  return skill.supports.filter((key, at): key is string => at !== index && key !== null);
}

/** Whether two supports do not go in one skill: they share a category, or are one gem twice. */
function rivals(data: Pick<GemCoreData, 'gems'>, key: string, other: string): boolean {
  const families = new Set(gemOf(data, other)?.families.map((family) => family.id));

  return key === other || gemOf(data, key)!.families.some((family) => families.has(family.id));
}

/** Whether the support supports the skill or a further skill it grants, the types its other supports add counted in. */
function supports(data: GemCoreData, skill: SkillInstance, index: number, rule: SupportRule): boolean {
  // The skill is in the data: supportProblem found it. The name and icon are only for a list of skills.
  const gems = Object.fromEntries([skill.gem, ...others(skill, index)].flatMap((key) => {
    const gem = gemOf(data, key);

    return gem === undefined ? [] : [[key, { ...gem, name: key, icon: null }]];
  }));
  const read = panelSkill({ gems, scaling: data.scaling }, skill.gem, others(skill, index))!;

  return supportPanel(rule, [read], { fromItem: skill.source === 'item' }).supportable.length > 0;
}

/**
 * Why the support does not go in the skill's socket at `index`, or `null` when it does: the skill has the socket, and its
 * gem may have as many; the gem is a support that supports the skill, or a further skill it grants, with the types the
 * skill's other supports add; and no other socket holds a support of one of its categories. The limits of the whole
 * character are `characterSupportProblem`'s.
 *
 * What the other sockets hold counts: Lightning Exposure goes in Freezing Mark only beside Charged Mark, whose further
 * skill it supports. So check a skill read back from a store once it has all its supports, each at its own socket.
 */
export function supportProblem(data: GemCoreData, skill: SkillInstance, index: number, support: string): SupportProblem | null {
  const gem = gemOf(data, support);
  const skillGem = gemOf(data, skill.gem);

  if (gem === undefined || skillGem === undefined) {
    return 'unknown';
  }

  if (gem.supportRule === null) {
    return 'not-support';
  }

  if (!Number.isInteger(index) || index < 0 || index >= Math.min(skill.supports.length, skillGem.maxSupportSockets)) {
    return 'no-socket';
  }

  if (!supports(data, skill, index, gem.supportRule)) {
    return 'unsupported';
  }

  return others(skill, index).some((other) => rivals(data, support, other)) ? 'category' : null;
}

/**
 * The skill with the support in its socket at `index`, in place of what was there.
 * @throws When it does not go there ({@link supportProblem}), saying why.
 */
export function socketSupport(data: GemCoreData, skill: SkillInstance, index: number, support: string): SkillInstance {
  const problem = supportProblem(data, skill, index, support);

  if (problem !== null) {
    throw new Error(`${support} does not go in socket ${index} of ${skill.gem}: ${problem}`);
  }

  return { ...skill, supports: skill.supports.map((content, at) => (at === index ? support : content)) };
}

/** The skill with its socket at `index` empty. */
export function unsocketSupport(skill: SkillInstance, index: number): SkillInstance {
  return { ...skill, supports: skill.supports.map((content, at) => (at === index ? null : content)) };
}
