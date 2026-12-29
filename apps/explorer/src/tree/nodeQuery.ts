import { searchNodes, searchQuestRewards } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, NodeKind, TreeData } from '@poe2-toolkit/tree-core';
import type { Scene } from '@poe2-toolkit/tree-scene';

/** What the parts list holds: the scene's nodes and quest rewards, by what tells one from the other. */
export type PartKind = NodeKind | 'questReward';

export interface Part {
  skill: number;
  kind: PartKind;
}

/** Everything the scene places that can be picked, by skill id. */
export function sceneParts(scene: Scene): Map<number, Part> {
  return new Map([
    ...scene.nodes.map((node): [number, Part] => [node.skill, node]),
    ...scene.questRewards.map(({ skill }): [number, Part] => [skill, { skill, kind: 'questReward' }]),
  ]);
}

/** The nodes and quest rewards tree-core finds. */
function search(data: TreeData, allocation: BuildAllocation, matches: (text: string) => boolean): Set<number> {
  return new Set([...searchNodes(data, matches, allocation), ...searchQuestRewards(data, matches)]);
}

/** The search box: a case-insensitive substring of the shown name or a stat line, or the exact skill id. */
export function findNodes(data: TreeData, allocation: BuildAllocation, query: string): Set<number> {
  const needle = query.trim().toLowerCase();
  const all = search(data, allocation, () => true);

  if (needle === '') {
    return all;
  }

  const hits = search(data, allocation, (text) => text.toLowerCase().includes(needle));
  const id = /^\d+$/.test(needle) ? Number(needle) : null;

  if (id !== null && all.has(id)) {
    hits.add(id);
  }

  return hits;
}

/** The kinds among the parts, in the order they first appear, for the filter chips. */
export function nodeKinds(nodes: readonly Part[]): PartKind[] {
  return [...new Set(nodes.map((node) => node.kind))];
}

/** The hits in skill id order, kept to the picked kinds (none picked keeps every kind). */
export function listNodes(
  hits: Set<number>,
  placed: ReadonlyMap<number, Part>,
  kinds: ReadonlySet<PartKind>,
): Part[] {
  return [...hits]
    .sort((a, b) => a - b)
    .flatMap((skill) => {
      const node = placed.get(skill);

      return node && (kinds.size === 0 || kinds.has(node.kind)) ? [node] : [];
    });
}
