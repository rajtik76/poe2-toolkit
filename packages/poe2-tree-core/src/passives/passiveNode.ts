/** The passive nodes as a build has them ({@link PassiveNode}): the state a view places and draws, with no geometry computed. */

import type { BuildAllocation, PassiveNode, TreeData, TreeNode } from '../types.js';
import { classifyNode } from './nodeKind.js';
import { nodeShower } from './shownNode.js';
import { nodeVisibility } from './visibility.js';

/** Resolves the build's overrides and unlocks once, for any number of its nodes. */
function passiveNodeOf(data: TreeData, allocation: BuildAllocation | undefined): (node: TreeNode) => PassiveNode {
  const show = nodeShower(data, allocation);
  const { allocated, isVisible } = nodeVisibility(data, allocation);

  return (node) => {
    const isAllocated = allocated.has(node.skill);
    const weaponSet = isAllocated ? allocation?.weaponSets?.[node.skill] : undefined;
    const jewel = allocation?.jewels?.[node.skill];

    return {
      skill: node.skill,
      kind: classifyNode(node),
      node: show(node),
      allocated: isAllocated,
      visible: isVisible(node),
      ...(weaponSet !== undefined ? { weaponSet } : {}),
      ...(jewel ? { jewel } : {}),
    };
  };
}

/** Every node of the tree as the build has it, the ones it does not show included ({@link PassiveNode.visible}). */
export function passiveNodes(data: TreeData, allocation?: BuildAllocation): PassiveNode[] {
  return Object.values(data.nodes).map(passiveNodeOf(data, allocation));
}

/** One node as the build has it; `undefined` for an unknown id. For many nodes take {@link passiveNodes}. */
export function passiveNode(data: TreeData, skill: number, allocation?: BuildAllocation): PassiveNode | undefined {
  const node = data.nodes[skill];

  return node ? passiveNodeOf(data, allocation)(node) : undefined;
}
