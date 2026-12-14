import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { classifyNode, overrideTargetIds } from '@poe2-toolkit/tree-core';
import type { NodeKind, TreeData } from '@poe2-toolkit/tree-core';

/** A row of the list: a node or a keyword, with what the row shows. */
export interface TooltipRow {
  key: string;
  name: string;
  /** The node's kind or "keyword". */
  kind: NodeKind | 'keyword';
  /** The skill id, or the keyword's id. */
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
