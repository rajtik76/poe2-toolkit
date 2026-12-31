/**
 * The search sheet's text search across every sheet's data: what each extractor wrote, matched by its own words (a
 * name, a stat line, a key), and where in the explorer each hit opens. Text search only: nothing here derives game data.
 */

import type { Gem } from '@poe2-toolkit/gem-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { searchNodes } from '@poe2-toolkit/tree-core';
import type { TreeData } from '@poe2-toolkit/tree-core';
import { withAugmentsPick } from '../augments/urlState';
import { withGemPick } from '../gems/urlState';
import { NO_ITEM, withItemsPick } from '../items/urlState';
import type { ModEntry } from '../mods/modQuery';
import { NO_MOD, withModsPick } from '../mods/urlState';
import { withTooltipPick } from '../tooltips/urlState';
import { withSelectedNode } from '../tree/urlState';
import { matchesId } from './matchesId';

/** What a hit is, in the order the sheet lists them. */
export const HIT_KINDS = ['node', 'gem', 'item', 'mod', 'augment', 'keyword'] as const;

export type HitKind = (typeof HIT_KINDS)[number];

/** Each kind as the sheet names it, and the sheet a hit of it opens on. */
export const HIT_KIND_LABELS: Record<HitKind, { label: string; sheet: string }> = {
  node: { label: 'Passive', sheet: 'Tree' },
  gem: { label: 'Gem', sheet: 'Gems' },
  item: { label: 'Item', sheet: 'Items' },
  mod: { label: 'Mod', sheet: 'Mods' },
  augment: { label: 'Augment', sheet: 'Augments' },
  keyword: { label: 'Keyword', sheet: 'Tooltips' },
};

/** The data searched, each sheet's as it loads: `null` until it has. */
export interface SearchSources {
  tree: TreeData | null;
  gems: Readonly<Record<string, Gem>> | null;
  items: ItemData | null;
  /** The Mods sheet's entries, so both sheets find a mod by the same text. */
  mods: readonly ModEntry[] | null;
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

/** The record as a hit, where the search (in lower case) is in its name, its key ({@link matchesId}) or one of its lines. */
function hitOf(kind: HitKind, id: string, name: string, texts: readonly string[], needle: string): SearchHit[] {
  const matches = (text: string) => text.toLowerCase().includes(needle);

  if (matches(name) || matchesId(id, needle)) {
    return [{ kind, id, name, line: null }];
  }

  const line = texts.find(matches);

  return line === undefined ? [] : [{ kind, id, name, line }];
}

/**
 * Every record whose name, key or a line of it holds the query (case-insensitive), by kind in {@link HIT_KINDS}' order
 * and by name: the passives the tree shows (tree-core's `searchNodes`, its name or a stat line), gems (name, key),
 * items (name, key; one of several bases of a name with its key for the line), mods (name, key, a line as an item shows it), augments (name, key, an effect) and tooltip keywords (term, key). None under
 * {@link MIN_QUERY} letters.
 */
export function search(sources: SearchSources, query: string): SearchHit[] {
  const needle = query.trim().toLowerCase();

  if (needle.length < MIN_QUERY) {
    return [];
  }

  const { tree, gems, items, mods, runes, keywords } = sources;
  // The passives the tree shows: tree-core's rules for what can be a hit, then each by its name or a stat line.
  const nodes =
    tree === null ? [] : [...searchNodes(tree, (text) => text.toLowerCase().includes(needle))].flatMap((skill) => hitOf('node', String(skill), tree.nodes[skill]!.name, tree.nodes[skill]!.stats, needle));
  const byName = (a: SearchHit, b: SearchHit) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id);

  return [
    ...nodes.sort(byName),
    ...Object.entries(gems ?? {})
      .flatMap(([key, gem]) => hitOf('gem', key, gem.name, [], needle))
      .sort(byName),
    ...Object.entries(items ?? {})
      .flatMap(([id, item]) => hitOf('item', id, item.name, [], needle).map((hit) => ({ ...hit, line: item.baseVariants === null ? null : id })))
      .sort(byName),
    ...(mods ?? [])
      .flatMap(({ id, mod, texts }) => hitOf('mod', id, mod.name ?? id, texts, needle))
      .sort(byName),
    ...Object.entries(runes ?? {})
      .flatMap(([id, rune]) => hitOf('augment', id, rune.name, rune.effects, needle))
      .sort(byName),
    ...Object.entries(keywords ?? {})
      .flatMap(([id, keyword]) => hitOf('keyword', id, keyword.term, [], needle))
      .sort(byName),
  ];
}

/** Where in the explorer a hit opens: on its own sheet with it picked. */
export function hitHref(origin: string, hit: SearchHit): string {
  const sheet = (key: string) => `${origin}/?sheet=${key}`;

  switch (hit.kind) {
    case 'node':
      return withSelectedNode(`${origin}/`, Number(hit.id));
    case 'gem':
      return withGemPick(sheet('gems'), { gem: hit.id, level: 1 });
    case 'item':
      return withItemsPick(sheet('items'), { ...NO_ITEM, item: hit.id });
    case 'mod':
      return withModsPick(sheet('mods'), { ...NO_MOD, mod: hit.id });
    case 'augment':
      return withAugmentsPick(sheet('augments'), { augment: hit.id });
    case 'keyword':
      return withTooltipPick(sheet('tooltips'), { kind: 'keyword', id: hit.id });
  }
}
