import { searchNodes } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, NodeKind, TreeData } from '@poe2-toolkit/tree-core';
import type { PlacedNode } from '@poe2-toolkit/tree-scene';

/** The search box: a case-insensitive substring of the shown name or a stat line, or the exact skill id. */
export function findNodes(data: TreeData, allocation: BuildAllocation, query: string): Set<number> {
  const needle = query.trim().toLowerCase();
  const all = searchNodes(data, () => true, allocation);

  if (needle === '') {
    return all;
  }

  const hits = searchNodes(data, (text) => text.toLowerCase().includes(needle), allocation);
  const id = /^\d+$/.test(needle) ? Number(needle) : null;

  if (id !== null && all.has(id)) {
    hits.add(id);
  }

  return hits;
}

/** The kinds among the nodes, in the order they first appear, for the filter chips. */
export function nodeKinds(nodes: readonly PlacedNode[]): NodeKind[] {
  return [...new Set(nodes.map((node) => node.kind))];
}

/** The hits in skill id order, kept to the picked kinds (none picked keeps every kind). */
export function listNodes(
  hits: Set<number>,
  placed: ReadonlyMap<number, PlacedNode>,
  kinds: ReadonlySet<NodeKind>,
): PlacedNode[] {
  return [...hits]
    .sort((a, b) => a - b)
    .flatMap((skill) => {
      const node = placed.get(skill);

      return node && (kinds.size === 0 || kinds.has(node.kind)) ? [node] : [];
    });
}
