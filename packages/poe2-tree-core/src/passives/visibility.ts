/** Which nodes the tree shows to a build. Shared by {@link passiveNodes} and node search, so a search never hits a node that is not on screen. */

import type { BuildAllocation, TreeData, TreeNode } from '../types.js';
import { ascendancyStartNode, isUnlocked } from './allocate.js';
import { withVariantPicks } from './variants.js';

export interface NodeVisibility {
  /** The allocated ids plus the active ascendancy's start node and the roots of the Atlas' trees, which count as allocated. */
  allocated: Set<number>;
  /** False for nodes without a group (nothing to place them by), class starts, hidden sockets and conditional nodes still locked. */
  isVisible: (node: TreeNode) => boolean;
}

export function nodeVisibility(data: TreeData, allocation: BuildAllocation | undefined): NodeVisibility {
  const allocated = new Set(allocation?.allocated ?? []);

  // The active ascendancy's start node is implicitly allocated, so its rails into the first allocated nodes render active.
  // A replacing ascendancy (Abyssal Lich) starts from the disc it plays on.
  const ascStart = allocation?.ascendId ? ascendancyStartNode(data, allocation.ascendId) : undefined;

  if (ascStart !== undefined) {
    allocated.add(ascStart);
  }

  // So are the roots of the Atlas' trees.
  for (const { root } of data.atlasTrees ?? []) {
    allocated.add(root);
  }

  // A conditional node (GGG `unlockConstraint`) shows only once ALL its unlock nodes are allocated (PoB's checkUnlockConstraints); one without unlock nodes stays hidden.
  // Like PoB, this reads the allocation as given. Pathing opens it only through unlock nodes connected to the start, so in a
  // broken import (an unlock node cut off) it shows but can't be allocated.
  // A variant node's pick counts too: some 1.0 nodes unlock on a pick (Lessons in War's conduits).
  const unlocking = withVariantPicks(data, allocated, allocation?.variantChoices);

  return {
    allocated,
    // Class-start nodes are invisible launch points (the centre layout reads them from the data); hidden Sinister sockets are not part of the base tree.
    isVisible: (node) => data.groups[node.group] !== undefined && !isClassStart(node) && !isHiddenSocket(node) && isUnlocked(node, unlocking),
  };
}

function isClassStart(node: TreeNode): boolean {
  return (node.classesStart?.length ?? 0) > 0;
}

function isHiddenSocket(node: TreeNode): boolean {
  return node.noRadius === true && node.isJewelSocket === true;
}
