import type { Gem } from '@poe2-toolkit/gem-extractor';
import type { Rune, RuneData } from '@poe2-toolkit/rune-extractor';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { classifyNode, overrideTargetIds } from '@poe2-toolkit/tree-core';
import type { NodeKind, TreeData } from '@poe2-toolkit/tree-core';

/** A row of the list: a node, a keyword, a gem or an augment, with what the row shows. */
export interface TooltipRow {
  key: string;
  name: string;
  /** The node's kind, "keyword", "gem" or "augment". */
  kind: NodeKind | 'keyword' | 'gem' | 'augment';
  /** The skill id, the keyword's id, the gem's key, or the augment's name. */
  id: string;
  /** What the row's second column shows in place of the id: an augment's type. */
  detail?: string;
}

/**
 * Every node of the tree, of any class or ascendancy, that the search finds: a case-insensitive part of its name or a
 * stat line, or its id. By name. The nodes only a class override lends its text to are left out: they show through the
 * node they replace.
 */
export function nodeRows(data: TreeData, query: string): TooltipRow[] {
  const needle = query.trim().toLowerCase();
  const overrides = overrideTargetIds(data);

  return Object.values(data.nodes)
    .filter((node) => !overrides.has(node.skill) && node.name !== '')
    .filter(
      (node) =>
        needle === '' ||
        String(node.skill) === needle ||
        [node.name, ...node.stats].some((text) => text.toLowerCase().includes(needle)),
    )
    .map((node): TooltipRow => ({ key: `node-${node.skill}`, name: node.name, kind: classifyNode(node), id: String(node.skill) }))
    .sort((a, b) => a.name.localeCompare(b.name) || Number(a.id) - Number(b.id));
}

/** The node kinds among the node rows, in the order they first appear, for the filter chips. */
export function rowKinds(rows: readonly TooltipRow[]): NodeKind[] {
  return [...new Set(rows.map((row) => row.kind as NodeKind))];
}

/** The node rows kept to the picked kinds; none picked keeps every row. */
export function ofKinds(rows: readonly TooltipRow[], kinds: ReadonlySet<NodeKind>): TooltipRow[] {
  return kinds.size === 0 ? [...rows] : rows.filter((row) => kinds.has(row.kind as NodeKind));
}

/** The keyword popups whose title or id holds the search, case-insensitive, by title. */
export function keywordRows(tooltips: TooltipData, query: string): TooltipRow[] {
  const needle = query.trim().toLowerCase();

  return Object.entries(tooltips.keywords)
    .filter(([id, keyword]) => needle === '' || keyword.term.toLowerCase().includes(needle) || id.toLowerCase().includes(needle))
    .map(([id, keyword]): TooltipRow => ({ key: `keyword-${id}`, name: keyword.term, kind: 'keyword', id }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The chip that keeps lineage gems (`Gem.lineage`), beside one per `Gem.kind`. */
export const LINEAGE_CHIP = 'lineage';

/** The gem list's chips: each `Gem.kind` the gems have, in the order they first appear, then lineage when any is. */
export function gemChips(gems: Record<string, Gem>): string[] {
  const values = Object.values(gems);

  return [...new Set(values.map((gem) => gem.kind)), ...(values.some((gem) => gem.lineage) ? [LINEAGE_CHIP] : [])];
}

/**
 * The gems whose name or key holds the search, case-insensitive, by name. Picked kinds keep a gem of any of them; the
 * lineage chip keeps lineage gems only. No chip keeps every gem.
 */
export function gemRows(gems: Record<string, Gem>, query: string, chips: ReadonlySet<string> = new Set()): TooltipRow[] {
  const needle = query.trim().toLowerCase();
  const kinds = [...chips].filter((chip) => chip !== LINEAGE_CHIP);

  return Object.entries(gems)
    .filter(([, gem]) => (kinds.length === 0 || kinds.includes(gem.kind)) && (!chips.has(LINEAGE_CHIP) || gem.lineage))
    .filter(([key, gem]) => needle === '' || gem.name.toLowerCase().includes(needle) || key.toLowerCase().includes(needle))
    .map(([key, gem]): TooltipRow => ({ key: `gem-${key}`, name: gem.name, kind: 'gem', id: key }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

/** The slots an augment's lines name, its bonded ones too, as the player reads them ("Martial Weapon", "Helmets"), in their order. */
export function augmentSlots(rune: Rune): string[] {
  const shown = [...rune.effectsMarkup, ...rune.bondedMarkup].map((line) => line.replace(/\[([^\]|]*\|)?([^\]]*)\]/g, '$2'));

  return [...new Set(shown.flatMap((line) => (line.includes(': ') ? [line.slice(0, line.indexOf(': '))] : [])))];
}

/** The augment list's chips: each type the augments have ("Rune", "Soul Core", "Idol", ...), in the order they first appear. */
export function augmentChips(runes: RuneData): string[] {
  return [...new Set(Object.values(runes).flatMap((rune) => (rune.type === null ? [] : [rune.type])))];
}

/**
 * The augments whose name holds the search, case-insensitive, by name. Picked types keep an augment of any of them; no
 * chip keeps every augment.
 */
export function augmentRows(runes: RuneData, query: string, types: ReadonlySet<string> = new Set()): TooltipRow[] {
  const needle = query.trim().toLowerCase();

  return Object.entries(runes)
    .filter(([, rune]) => types.size === 0 || (rune.type !== null && types.has(rune.type)))
    .filter(([name]) => needle === '' || name.toLowerCase().includes(needle))
    .map(([name, rune]): TooltipRow => ({ key: `augment-${name}`, name, kind: 'augment', id: name, ...(rune.type !== null && { detail: rune.type }) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
