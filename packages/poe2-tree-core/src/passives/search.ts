/** Node search by name or stat text, under the tree's rules for what can be a hit. */

import type { BuildAllocation, TreeData } from '../types.js';
import { ascendancyNodeOwner } from './ascendancy.js';
import { nodeShower, overrideTargetIds } from './shownNode.js';
import { nodeVisibility } from './visibility.js';

/**
 * Nodes whose shown name or a shown stat line passes `matches`. How a query becomes the predicate (substring, regex,
 * minimum length) is up to the caller. A node matches on what the build shows ({@link shownNode}), and only a node on
 * screen can match: no override target, no class start or locked node, and of the ascendancy nodes only those of the
 * active disc (`allocation.ascendId`, a replacing ascendancy resolved to the disc it plays on).
 */
export function searchNodes(data: TreeData, matches: (text: string) => boolean, allocation?: BuildAllocation): Set<number> {
  const show = nodeShower(data, allocation);
  const { isVisible } = nodeVisibility(data, allocation);
  const overrideTargets = overrideTargetIds(data);
  const discOwner = allocation?.ascendId ? ascendancyNodeOwner(data, allocation.ascendId) : undefined;
  const hits = new Set<number>();

  for (const node of Object.values(data.nodes)) {
    if (overrideTargets.has(node.skill) || !isVisible(node)) {
      continue;
    }

    if (node.ascendancyName && node.ascendancyName !== discOwner) {
      continue;
    }

    const shown = show(node);

    if ((shown.name && matches(shown.name)) || shown.stats.some(matches)) {
      hits.add(node.skill);
    }
  }

  return hits;
}
