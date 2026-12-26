/** Which passives an amulet can be instilled with. */

import type { TreeNode } from '../types.js';

/**
 * The passives an amulet can be instilled with ("Allocates Shuriken"), by name, those of one name by skill id: the nodes
 * with a `recipe`, the Liquid Emotions that instil it. Not the notables alone: a jewel socket has one too (Zarokh's Gift),
 * and a notable of an ascendancy none. Two passives may share a name (Devastation): their stats tell them apart.
 */
export function instillableNodes<N extends Pick<TreeNode, 'skill' | 'name' | 'recipe'>>(data: { nodes: Readonly<Record<number, N>> }): N[] {
  return Object.values(data.nodes)
    .filter((node) => (node.recipe ?? []).length > 0)
    .sort((a, b) => a.name.localeCompare(b.name) || a.skill - b.skill);
}
