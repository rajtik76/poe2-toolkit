import type { Gem, GemColor, GemKind, GemRequirement, GemScaling } from '@poe2-toolkit/gem-extractor';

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
  return [gem.name, gem.nameTemplate ?? '', key, ...gem.tags].some((text) => text.toLowerCase().includes(needle));
}

/** The gems the list shows: the search hits, kept to the picked kinds and colours (none picked keeps all). */
export function findGems(
  entries: readonly GemEntry[],
  query: string,
  kinds: ReadonlySet<GemKind>,
  colors: ReadonlySet<GemColor>,
): GemEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter(
    (entry) =>
      (kinds.size === 0 || kinds.has(entry.gem.kind)) &&
      (colors.size === 0 || colors.has(entry.gem.color)) &&
      (needle === '' || matches(entry, needle)),
  );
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
