/**
 * The search sheet's text search across every sheet's data: what each extractor wrote, matched by its own words (a
 * name, a stat line, a key), and where in the explorer each hit opens. Text search only: nothing here derives game data.
 */

import type { Gem } from '@poe2-toolkit/gem-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { ModData } from '@poe2-toolkit/mod-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { searchNodes } from '@poe2-toolkit/tree-core';
import type { TreeData } from '@poe2-toolkit/tree-core';
import { withGemPick } from '../gems/urlState';
import { NO_ITEM, withItemsPick } from '../items/urlState';
import { withTooltipPick } from '../tooltips/urlState';
import { withSelectedNode } from '../tree/urlState';

/** What a hit is, in the order the sheet lists them. */
export const HIT_KINDS = ['node', 'gem', 'item', 'mod', 'augment', 'keyword'] as const;

export type HitKind = (typeof HIT_KINDS)[number];

/** Each kind as the sheet names it, and the file its records come from. */
export const HIT_KIND_LABELS: Record<HitKind, { label: string; file: string }> = {
  node: { label: 'Passive', file: 'tree/data.json, as tree-core reads it' },
  gem: { label: 'Gem', file: 'gems/gems.json' },
  item: { label: 'Item', file: 'items/items.json' },
  mod: { label: 'Mod', file: 'mods/mods.json' },
  augment: { label: 'Augment', file: 'runes/runes.json' },
  keyword: { label: 'Keyword', file: 'tooltips/tooltips.json, keywords' },
};

/** The data searched, each sheet's as it loads: `null` until it has. */
export interface SearchSources {
  tree: TreeData | null;
  gems: Readonly<Record<string, Gem>> | null;
  items: ItemData | null;
  mods: ModData | null;
  runes: RuneData | null;
  keywords: TooltipData['keywords'] | null;
}

/** A hit: the record's kind and key, its name, and the line of it that matched where that is not the name. */
export interface SearchHit {
  kind: HitKind;
  id: string;
  name: string;
  line: string | null;
}

/** The fewest letters a search runs on: one letter matches most of the data. */
export const MIN_QUERY = 2;

/** A record's name, and the other texts it is found by: its key, its lines. */
function hitOf(kind: HitKind, id: string, name: string, texts: readonly string[], matches: (text: string) => boolean): SearchHit[] {
  if (matches(name) || matches(id)) {
    return [{ kind, id, name, line: null }];
  }

  const line = texts.find(matches);

  return line === undefined ? [] : [{ kind, id, name, line }];
}

/**
 * Every record whose name, key or a line of it holds the query (case-insensitive), by kind in {@link HIT_KINDS}' order
 * and by name: the passives the tree shows (tree-core's `searchNodes`, its name or a stat line), gems (name, key),
 * items (name), mods (name, key, a stat line), augments (name, an effect) and tooltip keywords (term, key). None under
 * {@link MIN_QUERY} letters.
 */
export function search(sources: SearchSources, query: string): SearchHit[] {
  const needle = query.trim().toLowerCase();

  if (needle.length < MIN_QUERY) {
    return [];
  }

  const matches = (text: string) => text.toLowerCase().includes(needle);
  const { tree, gems, items, mods, runes, keywords } = sources;
  // The passives the tree shows: tree-core's rules for what can be a hit, then each by its name or a stat line.
  const nodes =
    tree === null ? [] : [...searchNodes(tree, matches)].flatMap((skill) => hitOf('node', String(skill), tree.nodes[skill]!.name, tree.nodes[skill]!.stats, matches));
  const byName = (a: SearchHit, b: SearchHit) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

  return [
    ...nodes.sort(byName),
    ...Object.entries(gems ?? {})
      .flatMap(([key, gem]) => hitOf('gem', key, gem.name, [], matches))
      .sort(byName),
    ...Object.keys(items ?? {})
      .flatMap((name) => hitOf('item', name, name, [], matches))
      .sort(byName),
    ...Object.entries(mods ?? {})
      .flatMap(([id, mod]) => hitOf('mod', id, mod.name ?? id, mod.stats, matches))
      .sort(byName),
    ...Object.entries(runes ?? {})
      .flatMap(([name, rune]) => hitOf('augment', name, name, rune.effects, matches))
      .sort(byName),
    ...Object.entries(keywords ?? {})
      .flatMap(([id, keyword]) => hitOf('keyword', id, keyword.term, [], matches))
      .sort(byName),
  ];
}

/** The record a hit stands for, as its extractor wrote it: what the detail panel shows. `null` once its data is gone. */
export function hitRecord(sources: SearchSources, hit: SearchHit): unknown {
  const own = <T,>(record: Readonly<Record<string, T>> | null): T | null => (record !== null && Object.hasOwn(record, hit.id) ? record[hit.id]! : null);

  switch (hit.kind) {
    case 'node':
      return sources.tree?.nodes[Number(hit.id)] ?? null;
    case 'gem':
      return own(sources.gems);
    case 'item':
      return own(sources.items);
    case 'mod':
      return own(sources.mods);
    case 'augment':
      return own(sources.runes);
    case 'keyword':
      return own(sources.keywords);
  }
}

/** Where in the explorer a hit opens, on its own sheet with it picked; `null` for a mod, which no sheet shows alone. */
export function hitHref(origin: string, hit: SearchHit): string | null {
  const sheet = (key: string) => `${origin}/?sheet=${key}`;

  switch (hit.kind) {
    case 'node':
      return withSelectedNode(`${origin}/`, Number(hit.id));
    case 'gem':
      return withGemPick(sheet('gems'), { gem: hit.id, level: 1 });
    case 'item':
      return withItemsPick(sheet('items'), { ...NO_ITEM, item: hit.id });
    case 'augment':
      return withTooltipPick(sheet('tooltips'), { kind: 'augment', name: hit.id, socketed: false, bonded: false, slot: null });
    case 'keyword':
      return withTooltipPick(sheet('tooltips'), { kind: 'keyword', id: hit.id });
    case 'mod':
      return null;
  }
}
