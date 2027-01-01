/**
 * Allocation on the Atlas tree: seven trees in one {@link TreeData}, each with a root and points of its own. The rules
 * inside a tree are the character tree's (see `allocate.ts`), from the tree's root, and a free node needs its path like any other; a change in one leaves the others as they are.
 */

import type { AtlasTree, BuildAllocation, TreeData } from '../types.js';
import { allocationOutcome, chooseVariant, pruneAllocation, toggleAllocationInMode, weaponSetRemovalSet, buildTreeGraph } from './allocate.js';
import type { AllocationOutcome, WeaponSetAllocation } from './allocate.js';
import { pointUsage } from './points.js';

/** What is allocated on the Atlas, all its trees together: nodes, and the picked option of those with a choice. */
export type AtlasAllocation = Pick<BuildAllocation, 'allocated' | 'variantChoices'>;

/** The points of one of the trees. */
export interface AtlasPoints {
  /** {@link AtlasTree.id} */
  id: string;
  /** Points spent: the allocated nodes less the root and the free ones. The game's counter shows the points earned instead. */
  used: number;
  /** The most points the tree takes. A player may have fewer. */
  max: number;
}

/** The points of every tree, in the order the game lists the trees. Empty for a tree that is not the Atlas'. */
export function atlasPoints(data: TreeData, allocation: AtlasAllocation): AtlasPoints[] {
  return (data.atlasTrees ?? []).map((tree) => ({
    id: tree.id,
    used: pointUsage(data, { allocated: partOf(data, tree, allocation).allocated.filter((id) => id !== tree.root) }).main,
    max: tree.maxPoints,
  }));
}

/**
 * A click on `target`: allocates the shortest path to it in its tree, or removes it with what is then cut off from the
 * root. A root and an unknown node change nothing. The caller owns the points a player has.
 */
export function toggleAtlasNode(data: TreeData, allocation: AtlasAllocation, target: number): AtlasAllocation {
  return inTreeOf(data, allocation, target, (part, { root }) => toggleAllocationInMode(data, root, part, target, 0));
}

/** What {@link toggleAtlasNode} would do, for a hover preview, or `null` when it changes nothing. */
export function atlasOutcome(data: TreeData, allocation: AtlasAllocation, target: number): AllocationOutcome | null {
  const tree = treeOfNode(data, target);

  if (!tree) {
    return null;
  }

  const part = partOf(data, tree, allocation);

  if (!part.allocated.includes(target)) {
    return allocationOutcome(data, tree.root, part, target, 0);
  }

  const remove = weaponSetRemovalSet(buildTreeGraph(data, tree.root), tree.root, new Set(part.allocated), {}, target, data);

  return remove.size > 0 ? { add: [], remove: [...remove], promote: [] } : null;
}

/**
 * Picks `option` (one of the node's `options`) on an allocated node with a choice; anything else changes nothing. The
 * game lets the pick be changed at any time. A node allocated without one counts as its first option.
 */
export function chooseAtlasOption(data: TreeData, allocation: AtlasAllocation, node: number, option: number): AtlasAllocation {
  return inTreeOf(data, allocation, node, (part, { root }) => chooseVariant(data, part, node, option, root));
}

/** `allocation` cut down to what each tree still connects to its root, for one made on an older patch. */
export function pruneAtlasAllocation(data: TreeData, allocation: AtlasAllocation): AtlasAllocation {
  return merged((data.atlasTrees ?? []).map((tree) => pruneAllocation(data, tree.root, partOf(data, tree, allocation))));
}

function treeOfNode(data: TreeData, node: number): AtlasTree | undefined {
  const id = data.nodes[node]?.atlasTree;

  return data.atlasTrees?.find((tree) => tree.id === id);
}

/** What `allocation` has of the nodes `has` admits. */
function pick({ allocated, variantChoices = {} }: AtlasAllocation, has: (node: number) => boolean): WeaponSetAllocation & Required<AtlasAllocation> {
  return {
    allocated: allocated.filter(has),
    weaponSets: {},
    variantChoices: Object.fromEntries(Object.entries(variantChoices).filter(([node]) => has(Number(node)))),
  };
}

function partOf(data: TreeData, tree: AtlasTree, allocation: AtlasAllocation): WeaponSetAllocation {
  return pick(allocation, (node) => data.nodes[node]?.atlasTree === tree.id);
}

/** Changes the tree `node` is on and puts the others back beside it. */
function inTreeOf(
  data: TreeData,
  allocation: AtlasAllocation,
  node: number,
  change: (part: WeaponSetAllocation, tree: AtlasTree) => WeaponSetAllocation,
): AtlasAllocation {
  const tree = treeOfNode(data, node);

  if (!tree) {
    return allocation;
  }

  return merged([pick(allocation, (id) => data.nodes[id]?.atlasTree !== tree.id), change(partOf(data, tree, allocation), tree)]);
}

function merged(parts: readonly AtlasAllocation[]): AtlasAllocation {
  return {
    allocated: parts.flatMap(({ allocated }) => allocated),
    variantChoices: Object.assign({}, ...parts.map(({ variantChoices }) => variantChoices)) as Record<number, number>,
  };
}
