import type { Gem, GemColor, GemRequirement, GemScaling, GemType, SupportRule } from '@poe2-toolkit/gem-extractor';
import { canSupport } from '@poe2-toolkit/gem-extractor/skill-types';
import { matchesId } from '../search/matchesId';

/** A gem with the key the extractor files it under. */
export interface GemEntry {
  key: string;
  gem: Gem;
}

/** Every gem, by name and then key, so the list reads alphabetically and same-named gems keep a stable order. */
export function gemEntries(gems: Record<string, Gem>): GemEntry[] {
  return Object.entries(gems)
    .map(([key, gem]) => ({ key, gem }))
    .sort((a, b) => a.gem.name.localeCompare(b.gem.name) || a.key.localeCompare(b.key));
}

/** The values a field takes across the gems, in the order they first appear, for the filter chips. */
export function valuesOf<T>(entries: readonly GemEntry[], field: (gem: Gem) => T): T[] {
  return [...new Set(entries.map(({ gem }) => field(gem)))];
}

/** The search box: a case-insensitive substring of the name, the game's name template, the key or a tag. */
function matches({ key, gem }: GemEntry, needle: string): boolean {
  return matchesId(key, needle) || [gem.name, gem.nameTemplate ?? '', ...gem.tags].some((text) => text.toLowerCase().includes(needle));
}

/** The gems the list shows: the search hits, kept to the picked kinds and colours (none picked keeps all). */
export function findGems(
  entries: readonly GemEntry[],
  query: string,
  kinds: ReadonlySet<GemType>,
  colors: ReadonlySet<GemColor>,
): GemEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter(
    (entry) =>
      (kinds.size === 0 || kinds.has(entry.gem.type)) &&
      (colors.size === 0 || colors.has(entry.gem.color)) &&
      (needle === '' || matches(entry, needle)),
  );
}

/** A skill gem a support can support, by its own skill or only by further skills it grants, as the game lists it. */
export interface SupportableGem extends GemEntry {
  /** The gem's own skill takes the support. */
  ownSkill: boolean;
  /** The names (or ids, for a nameless one) of the further skills that take it: Wind Dancer's Gale Force. */
  grantedSkills: string[];
}

/**
 * The skill gems a support with `rule` can support, as the "Supportable Skills" panel of its tooltip lists them: each
 * gem whose own skill or a further skill it grants passes `canSupport`, in the list's order.
 */
export function supportableGems(entries: readonly GemEntry[], scaling: Record<string, GemScaling>, rule: SupportRule): SupportableGem[] {
  return entries.flatMap((entry) => {
    // A support gem is no skill to support: a skill it grants (Charged Mark's trigger) is listed under the skill it is
    // socketed into, which only a build knows.
    if (entry.gem.skillTypes === null) {
      return [];
    }

    const ownSkill = canSupport(rule, entry.gem.skillTypes);
    const grantedSkills = (scaling[entry.key]?.grantedSkills ?? [])
      .filter((skill) => skill.skillTypes !== null && canSupport(rule, skill.skillTypes))
      .map((skill) => skill.name ?? skill.id);

    return ownSkill || grantedSkills.length > 0 ? [{ ...entry, ownSkill, grantedSkills }] : [];
  });
}

/**
 * Every gem level the data has for a gem, in either map, in order. The two do not always agree: a support with flat
 * bonuses has one scaling level but a requirement per level it can reach.
 */
export function levelsOf(scaling: GemScaling | undefined, requirement: GemRequirement | undefined): number[] {
  const levels = [...(scaling?.levels.map((entry) => entry.level) ?? []), ...Object.keys(requirement?.levels ?? {}).map(Number)];

  return [...new Set(levels)].sort((a, b) => a - b);
}

/** The level to show for a wanted one: that level, else the highest below it, else the gem's first. */
export function shownLevel(levels: readonly number[], wanted: number): number | undefined {
  return levels.filter((level) => level <= wanted).at(-1) ?? levels[0];
}
