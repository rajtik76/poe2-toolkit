/** Places one of the Atlas' trees: its nodes and lines as {@link buildScene} does, and the background, root and points counter of its screen. */

import { allocatedVariantOption, atlasPoints } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation, NodeKind, Point, TreeData, TreeNode, WorldRect } from '@poe2-toolkit/tree-core';

import type { PlacedNode, Scene } from '../types.js';
import { buildScene } from './buildScene.js';

/**
 * World diameters of a node's icon and frame. The game draws the frames at a unit to a pixel of their sprites, the
 * keystone's 218 by 222; the icons were measured on its screen (patch 1.0.1.2.3).
 */
const SIZES: Partial<Record<NodeKind, { icon: number; frame: number }>> = {
  keystone: { icon: 146, frame: 220 },
  notable: { icon: 100, frame: 151 },
};
const SMALL = { icon: 54, frame: 83 };
const ROOT = { icon: 0, frame: 122 };
/** The number of a picked option, its sprite a unit to a pixel: measured on a picture of the game. */
const NUMBER_SIZE = 100;
/** The counter's sprite, a unit to a pixel. */
const COUNTER = { width: 498, height: 127 };

export interface AtlasSceneOptions {
  /** What is allocated on the Atlas, the other trees' nodes among it. Omit for an unallocated tree. */
  allocation?: AtlasAllocation;
}

/**
 * The scene of the tree `id` ({@link TreeData.atlasTrees}), one at a time as the game shows them. `bounds` and
 * `mainBounds` are its nodes and the counter; the background reaches past them.
 *
 * @throws when `data` has no such tree.
 */
export function buildAtlasScene(data: TreeData, id: string, { allocation = { allocated: [] } }: AtlasSceneOptions = {}): Scene {
  const tree = data.atlasTrees?.find((one) => one.id === id);

  if (!tree) {
    throw new Error(`the data has no Atlas tree "${id}"`);
  }

  // A pick left over on a node given back counts for nothing: the node shows itself, as in its tooltip.
  const variantChoices = Object.fromEntries(Object.entries(allocation.variantChoices ?? {}).filter(([node]) => allocation.allocated.includes(Number(node))));
  const shown = { ...allocation, variantChoices };
  const own = Object.fromEntries(Object.entries(data.nodes).filter(([, node]) => node.atlasTree === id));
  const scene = buildScene({ ...data, nodes: own, atlasTrees: [tree] }, { allocation: shown });
  const nodes = scene.nodes.map((node): PlacedNode => {
    const isRoot = node.skill === tree.root;
    const number = optionNumber(own[node.skill]!, shown);
    const { icon, frame } = isRoot ? ROOT : SIZES[node.kind] ?? SMALL;

    return { ...node, iconSize: icon, frameSize: frame, radius: frame / 2, ...(number ? { option: { number, size: NUMBER_SIZE } } : {}), ...(isRoot ? { atlasRoot: id } : {}) };
  });
  const root = own[tree.root]!;
  const at = ({ x, y }: Point): Point => ({ x: root.x + x, y: root.y + y });
  const counter = { ...at(tree.art.counterOffset), ...COUNTER };
  const { used, max } = atlasPoints(data, allocation).find((points) => points.id === id)!;
  const bounds = boundsOf([
    ...nodes.map(({ x, y, frameSize }) => ({ x, y, width: frameSize, height: frameSize })),
    counter,
  ]);

  return {
    ...scene,
    nodes,
    bounds,
    mainBounds: bounds,
    atlas: { id, background: { ...at(tree.art.backgroundOffset), size: tree.art.backgroundSize }, counter: { ...counter, used, max } },
  };
}

/** The number of the option an allocated node has, its first one without a pick; 0 for any other node. */
function optionNumber(node: TreeNode, allocation: AtlasAllocation): number {
  const option = allocatedVariantOption(node, allocation);

  return option ? node.options!.indexOf(option) + 1 : 0;
}

/** The extent of boxes given by their centres. */
function boundsOf(boxes: readonly { x: number; y: number; width: number; height: number }[]): WorldRect {
  return {
    minX: Math.min(...boxes.map(({ x, width }) => x - width / 2)),
    minY: Math.min(...boxes.map(({ y, height }) => y - height / 2)),
    maxX: Math.max(...boxes.map(({ x, width }) => x + width / 2)),
    maxY: Math.max(...boxes.map(({ y, height }) => y + height / 2)),
  };
}
