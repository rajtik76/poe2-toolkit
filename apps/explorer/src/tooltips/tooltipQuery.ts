import type { Gem } from '@poe2-toolkit/gem-extractor';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { classifyNode, overrideTargetIds } from '@poe2-toolkit/tree-core';
import type { NodeKind, TreeData } from '@poe2-toolkit/tree-core';

/** A row of the list: a node or a keyword, with what the row shows. */
export interface TooltipRow {
  key: string;
  name: string;
  /** The node's kind, "keyword" or "gem". */
  kind: NodeKind | 'keyword' | 'gem';
  /** The skill id, the keyword's id, or the gem's key. */
  id: string;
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
