/** A skill and the supports in its sockets, by the game's data: which support goes in which socket of one skill. */

import { panelSkill, supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
import type { PanelSkill, SupportRule } from '@poe2-toolkit/gem-extractor/skill-types';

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

/** The rules of the supports a meta gem grants to the skills in its sockets: which it takes, and the types they get in it. None for another gem. */
function metaRules(data: Pick<GemCoreData, 'gems' | 'scaling'>, key: string): SupportRule[] {
  return gemOf(data, key)?.type === 'meta' ? (own(data.scaling, key)?.grantedSkills ?? []).flatMap((granted) => granted.supportRule ?? []) : [];
}

/** What {@link panelSkills} reads: a whole `GemData` fits. */
export interface PanelSkillsSource extends Pick<GemCoreData, 'scaling'> {
  gems: Readonly<Record<string, CoreGem & { name: string; icon: string | null }>>;
}

/**
 * The skill, then the skills socketed in it where it is a meta gem, as gem-extractor's `supportPanel` reads them for a
 * support's "Supportable Skills": each with the supports beside it, one in a meta gem with the types that gives it too.
 * A key the data lacks is left out.
 */
export function panelSkills(data: PanelSkillsSource, skill: { gem: string; supports: readonly (string | null)[] }): PanelSkill[] {
  const keys = skill.supports.filter((key) => key !== null);
  const meta = metaRules(data, skill.gem);
  const socketed = meta.length === 0 ? [] : keys.filter((key) => gemOf(data, key)?.type === 'active');
  const beside = keys.filter((key) => !socketed.includes(key));
  const inside = socketed.map((key) => {
    // In the data: it was picked by its type.
    const inner = panelSkill(data, key, beside)!;

    return { ...inner, supports: [...meta, ...inner.supports!] };
  });

  const own = panelSkill(data, skill.gem, beside);

  return own === null ? inside : [own, ...inside];
}

/** The data with the gems of these keys alone, named by their keys: a name and an icon are only for a list of skills. */
function named(data: GemCoreData, keys: readonly string[]): PanelSkillsSource {
  const gems = Object.fromEntries(keys.flatMap((key) => {
    const gem = gemOf(data, key);

    return gem === undefined ? [] : [[key, { ...gem, name: key, icon: null }]];
  }));

  return { gems, scaling: data.scaling };
}

/**
 * Whether the support supports the skill, a further skill it grants, or a skill socketed in it (a meta gem's), the types
 * its other supports and the meta gem itself add counted in.
 */
function supports(data: GemCoreData, skill: SkillInstance, index: number, rule: SupportRule): boolean {
  const beside = others(skill, index);
  // A skill in a meta gem is a gem, whatever gives the meta gem.
  const [own, ...inside] = panelSkills(named(data, [skill.gem, ...beside]), { gem: skill.gem, supports: beside });

  return supportPanel(rule, [own!], { fromItem: skill.source === 'item' }).supportable.length > 0 || supportPanel(rule, inside).supportable.length > 0;
}

/** The ways to get a skill that is no gem to socket: something grants it. */
const GRANTED: readonly string[] = ['itemBase', 'itemMod', 'passive', 'weapon'];

/**
 * Whether the skill is a meta gem that takes the other in its sockets, by the other's own types and further skills: the
 * supports beside it change nothing of it. One meta gem never goes in another, nor a skill that is never a gem.
 */
function takesSkill(data: GemCoreData, meta: string, key: string): boolean {
  const { type, origins } = gemOf(data, key)!;

  if (type !== 'active' || (origins.length > 0 && origins.every((origin) => GRANTED.includes(origin)))) {
    return false;
  }

  return metaRules(data, meta).some((rule) => supportPanel(rule, panelSkills(named(data, [key]), { gem: key, supports: [] })).supportable.length > 0);
}

/**
 * Why the support does not go in the skill's socket at `index`, or `null` when it does: the skill has the socket, and its
 * gem may have as many; the gem is a support that supports the skill, or a further skill it grants, with the types the
 * skill's other supports add; and no other socket holds a support of one of its categories. The limits of the whole
 * character are `characterSupportProblem`'s.
 *
 * A meta gem's sockets take skill gems as well, those its own rule allows (Blasphemy the curses), and a support of any of
 * them. The number of skills some meta gems limit is not in the data.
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

  if (gem.supportRule === null && skillGem.type !== 'meta') {
    return 'not-support';
  }

  if (!Number.isInteger(index) || index < 0 || index >= Math.min(skill.supports.length, skillGem.maxSupportSockets)) {
    return 'no-socket';
  }

  if (gem.supportRule === null) {
    return takesSkill(data, skill.gem, support) ? null : 'unsupported';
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
