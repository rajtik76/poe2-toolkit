import type { Mod, ModData } from '@poe2-toolkit/mod-extractor';

/** A mod of the list: its key in mods.json and its entry. */
export interface ModEntry {
  id: string;
  mod: Mod;
}

/** Every mod, by key. */
export function modEntries(mods: ModData): ModEntry[] {
  return Object.entries(mods)
    .map(([id, mod]) => ({ id, mod }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The values one field of the mods takes, by name: the options of a filter. */
function valuesOf(entries: readonly ModEntry[], field: 'domain' | 'generationType'): string[] {
  return [...new Set(entries.map(({ mod }) => mod[field]))].sort((a, b) => a.localeCompare(b));
}

/** The domains the mods have ("Item", "Flask", "Monster"): the domain select. */
export function modDomains(entries: readonly ModEntry[]): string[] {
  return valuesOf(entries, 'domain');
}

/** The generation types the mods have ("Prefix", "Suffix", "Unique"): the generation select. */
export function generationTypes(entries: readonly ModEntry[]): string[] {
  return valuesOf(entries, 'generationType');
}

/** The tags the mods have, as the game names them ("Life", "Fire"), by name: the tag filter's values. */
export function modTags(entries: readonly ModEntry[]): string[] {
  return [...new Set(entries.flatMap(({ mod }) => mod.tags))].sort((a, b) => a.localeCompare(b));
}

/** What the list keeps. */
export interface ModFilter {
  query: string;
  /** Picked domains; none keeps every domain. */
  domains: ReadonlySet<string>;
  /** Picked generation types; none keeps every one. */
  types: ReadonlySet<string>;
  /** Picked tags; none keeps every mod, else one with a picked tag. */
  tags: ReadonlySet<string>;
}

/** The mods the filter keeps: the search in the name, the key or a stat line (case-insensitive), a picked domain, type and tag. */
export function findMods(entries: readonly ModEntry[], { query, domains, types, tags }: ModFilter): ModEntry[] {
  const needle = query.trim().toLowerCase();
  const matches = (text: string) => text.toLowerCase().includes(needle);

  return entries.filter(
    ({ id, mod }) =>
      (domains.size === 0 || domains.has(mod.domain)) &&
      (types.size === 0 || types.has(mod.generationType)) &&
      (tags.size === 0 || mod.tags.some((tag) => tags.has(tag))) &&
      (needle === '' || matches(id) || (mod.name !== null && matches(mod.name)) || mod.stats.some(matches)),
  );
}
