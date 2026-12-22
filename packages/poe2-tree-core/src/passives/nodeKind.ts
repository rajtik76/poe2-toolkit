/** Node classification, the cascade of PoB's `GetNodeTargetSize` (first match wins). */

import type { NodeKind, TreeNode } from '../types.js';

/** The flags {@link classifyNode} reads: a whole {@link TreeNode}, or only these, for a node known outside the tree. */
export type NodeKindFlags = Pick<
  TreeNode,
  'isAscendancyStart' | 'ascendancyName' | 'isJewelSocket' | 'isNotable' | 'isMastery' | 'isKeystone' | 'classesStart' | 'isAttribute'
>;

export function classifyNode(node: NodeKindFlags): NodeKind {
  if (node.isAscendancyStart) {
    return 'ascendancyStart';
  }

  if (node.ascendancyName) {
    return node.isNotable ? 'ascendancyNotable' : 'ascendancyNormal';
  }

  if (node.isJewelSocket) {
    return 'jewel';
  }

  if (node.isNotable) {
    return 'notable';
  }

  if (node.isMastery) {
    return 'mastery';
  }

  if (node.isKeystone) {
    return 'keystone';
  }

  if (node.classesStart && node.classesStart.length > 0) {
    return 'classStart';
  }

  if (node.isAttribute) {
    return 'attribute';
  }

  return 'normal';
}
