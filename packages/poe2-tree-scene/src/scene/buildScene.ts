/** Assembles a render-ready {@link Scene} from {@link TreeData} and the build state: nothing is left for the renderer to compute. */

import { passiveNodes } from '@poe2-toolkit/tree-core';
import type { TreeData, WorldRect } from '@poe2-toolkit/tree-core';

import { computeCentreLayout } from '../geometry/centre.js';
import { nodePosition } from '../geometry/orbit.js';
import type { PlacedConnection, PlacedEffect, PlacedNode, Scene, SceneOptions } from '../types.js';
import { placeConnection } from './connections.js';
import { placeJewelRadii } from './jewelRadii.js';
import { nodeTargetSize } from './nodeSize.js';
import { placeQuestRewards } from './questRewards.js';

export function buildScene(data: TreeData, opts: SceneOptions = {}): Scene {
  const passives = passiveNodes(data, opts.allocation);
  const passiveOf = new Map(passives.map((passive) => [passive.skill, passive]));
  const isAllocated = (id: number): boolean => passiveOf.get(id)?.allocated === true;

  const nodes: PlacedNode[] = [];
  const masteryEffects: PlacedEffect[] = [];
  const connections: PlacedConnection[] = [];
  const seenEdges = new Set<string>();
  const mainExtent = new Extent();

  for (const { node, kind, allocated, visible, weaponSet, jewel } of passives) {
    if (!visible) {
      continue;
    }

    const position = nodePosition(data, node.skill);

    const size = nodeTargetSize(node);

    nodes.push({
      skill: node.skill,
      x: position.x,
      y: position.y,
      kind,
      icon: node.icon,
      // The game draws each sprite at 2*width centred on the node, so the world diameter is twice the target width.
      iconSize: size.icon * 2,
      frameSize: size.overlay * 2,
      radius: Math.max(size.icon, size.overlay),
      allocated,
      ...(weaponSet !== undefined ? { weaponSet } : {}),
      ...(node.ascendancyName !== undefined ? { ascendancy: node.ascendancyName } : {}),
      ...(jewel ? { jewel } : {}),
    });

    if (!node.ascendancyName) {
      const reach = Math.max(size.icon, size.overlay) / 2;
      mainExtent.add(position.x, position.y, reach);
    }

    if (node.activeEffectImage) {
      // Notables carry an explicit effect size; masteries are the pattern (icon size doubles as effect size).
      const effectSize = (size.effect > 0 ? size.effect : size.icon) * 2;
      // A mastery lights up when any node it links to is allocated, as in-game.
      masteryEffects.push({
        skill: node.skill,
        x: position.x,
        y: position.y,
        size: effectSize,
        patternKey: node.activeEffectImage,
        active: node.connections.some((conn) => isAllocated(conn.id)),
      });
    }

    for (const conn of node.connections) {
      const target = passiveOf.get(conn.id);

      // Drop edges to/from class-start and mastery nodes (they would dangle, as they don't on the live tree), and to a
      // node the game draws no line to.
      if (
        !target?.visible ||
        node.isMastery ||
        target.node.isMastery ||
        node.hideConnection ||
        target.node.hideConnection
      ) {
        continue;
      }

      // Drop edges crossing the main-tree/ascendancy boundary: the ascendancy is a separate, relocated panel.
      if (Boolean(node.ascendancyName) !== Boolean(target.node.ascendancyName)) {
        continue;
      }

      const key = node.skill < conn.id ? `${node.skill}|${conn.id}` : `${conn.id}|${node.skill}`;

      if (seenEdges.has(key)) {
        continue;
      }

      seenEdges.add(key);

      try {
        // An edge bridging the two weapon sets is active in neither set's view.
        const crossSet = weaponSet !== undefined && target.weaponSet !== undefined && weaponSet !== target.weaponSet;
        const active = allocated && target.allocated && !crossSet;
        const placed = placeConnection(data, node.skill, conn.id, conn.arcCentre, active, conn.arcOrbit);

        if (active) {
          // A set tints an edge when both endpoints sit in that set or the shared tree: either end's set, if any, is the edge's.
          const set = weaponSet ?? target.weaponSet;

          if (set !== undefined) {
            placed.weaponSet = set;
          }
        }

        if (node.ascendancyName && node.ascendancyName === target.node.ascendancyName) {
          placed.ascendancy = node.ascendancyName;
        }

        connections.push(placed);
      } catch {
        // One unplaceable endpoint - drop the edge rather than fail the scene.
      }
    }
  }

  return {
    nodes,
    connections,
    masteryEffects,
    jewelRadii: placeJewelRadii(data, passives, opts.allocation),
    questRewards: placeQuestRewards(data, opts.allocation),
    centre: computeCentreLayout(data),
    bounds: data.bounds,
    mainBounds: mainExtent.toRect(data.bounds),
  };
}

class Extent {
  private minX = Infinity;
  private minY = Infinity;
  private maxX = -Infinity;
  private maxY = -Infinity;

  add(x: number, y: number, reach: number): void {
    this.minX = Math.min(this.minX, x - reach);
    this.minY = Math.min(this.minY, y - reach);
    this.maxX = Math.max(this.maxX, x + reach);
    this.maxY = Math.max(this.maxY, y + reach);
  }

  toRect(fallback: WorldRect): WorldRect {
    if (this.minX > this.maxX) {
      return fallback;
    }

    return { minX: this.minX, minY: this.minY, maxX: this.maxX, maxY: this.maxY };
  }
}
