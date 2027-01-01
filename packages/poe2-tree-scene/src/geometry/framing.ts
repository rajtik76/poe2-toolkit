/** World-space bounding boxes to frame the view on a build's allocation, a single class's region or a set of nodes. */

import type { Point, WorldRect } from '@poe2-toolkit/tree-core';
import type { PlacedNode, Scene } from '../types.js';
import { ascendancyDiscOwner, ascendancyOffset } from './ascendancyDisc.js';

function extend(rect: MutableRect, node: Pick<PlacedNode, 'x' | 'y' | 'radius'>, shift: Point = { x: 0, y: 0 }): void {
  const reach = node.radius > 0 ? node.radius : 1;
  const x = node.x + shift.x;
  const y = node.y + shift.y;
  rect.minX = Math.min(rect.minX, x - reach);
  rect.minY = Math.min(rect.minY, y - reach);
  rect.maxX = Math.max(rect.maxX, x + reach);
  rect.maxY = Math.max(rect.maxY, y + reach);
}

interface MutableRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function emptyRect(): MutableRect {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

function finalize(rect: MutableRect): WorldRect | null {
  if (rect.minX > rect.maxX) {
    return null;
  }

  return { minX: rect.minX, minY: rect.minY, maxX: rect.maxX, maxY: rect.maxY };
}

/** Allocated main-tree nodes (ascendancy nodes and the roots of the Atlas' trees excluded). `null` when nothing is allocated. */
export function allocatedBounds(scene: Scene): WorldRect | null {
  const rect = emptyRect();

  for (const node of scene.nodes) {
    if (node.allocated && !node.ascendancy && node.atlasRoot === undefined) {
      extend(rect, node);
    }
  }

  return finalize(rect);
}

/** Allocated bounds grown to include the hub, or the class portrait falls off-screen on a fresh import. `null` when nothing main-tree is allocated. */
export function allocatedBoundsWithCentre(scene: Scene): WorldRect | null {
  const bounds = allocatedBounds(scene);

  if (!bounds) {
    return null;
  }

  const hub = hubBounds(scene);

  return {
    minX: Math.min(bounds.minX, hub.minX),
    minY: Math.min(bounds.minY, hub.minY),
    maxX: Math.max(bounds.maxX, hub.maxX),
    maxY: Math.max(bounds.maxY, hub.maxY),
  };
}

/** World bounds of the centre hub, its ring art included. */
export function hubBounds(scene: Scene): WorldRect {
  const { centre, ring } = scene.centre;
  const reach = ring.frameRadius;

  return { minX: centre.x - reach, minY: centre.y - reach, maxX: centre.x + reach, maxY: centre.y + reach };
}

function angleDelta(a: number, b: number): number {
  let delta = a - b;

  while (delta > Math.PI) {
    delta -= 2 * Math.PI;
  }

  while (delta <= -Math.PI) {
    delta += 2 * Math.PI;
  }

  return delta;
}

/** Tree sector of one class: a main node belongs to the class whose rim direction (`ClassAnchor.startAngle`) is closest to its bearing. `null` for an unknown class or empty sector. */
export function classBounds(scene: Scene, classId: number): WorldRect | null {
  const anchors = scene.centre.classes;

  if (anchors.length === 0) {
    return null;
  }

  const { centre } = scene.centre;
  const rect = emptyRect();

  for (const node of scene.nodes) {
    if (node.ascendancy) {
      continue;
    }

    const bearing = Math.atan2(node.y - centre.y, node.x - centre.x);
    let nearest = anchors[0]!;
    let nearestDelta = Math.abs(angleDelta(bearing, nearest.startAngle));

    for (const anchor of anchors) {
      const delta = Math.abs(angleDelta(bearing, anchor.startAngle));

      if (delta < nearestDelta) {
        nearest = anchor;
        nearestDelta = delta;
      }
    }

    if (nearest.classId === classId) {
      extend(rect, node);
    }
  }

  return finalize(rect);
}

export interface NodeBoundsOptions {
  /** World units added on every side. Default 0. */
  padding?: number;
  /** Active ascendancy id: its disc's nodes count at their relocated hub position. Other ascendancy nodes never count. */
  ascendancy?: string;
}

/**
 * Box around the given nodes, e.g. to focus the view on a search hit or a selection. Ascendancy nodes count only on
 * the active disc, shifted into the hub as the renderer draws it. A quest reward's id counts too. `null` when none of the ids is in the scene.
 */
export function nodeBounds(scene: Scene, skills: Iterable<number>, options: NodeBoundsOptions = {}): WorldRect | null {
  const wanted = new Set(skills);
  const discOwner = ascendancyDiscOwner(scene, options.ascendancy);
  const discShift = ascendancyOffset(scene, options.ascendancy);
  const rect = emptyRect();

  for (const node of scene.nodes) {
    if (!wanted.has(node.skill)) {
      continue;
    }

    if (!node.ascendancy) {
      extend(rect, node);
    } else if (discShift && node.ascendancy === discOwner) {
      extend(rect, node, discShift);
    }
  }

  for (const reward of scene.questRewards) {
    if (wanted.has(reward.skill)) {
      extend(rect, reward);
    }
  }

  const bounds = finalize(rect);
  const padding = options.padding ?? 0;

  if (!bounds || padding === 0) {
    return bounds;
  }

  return {
    minX: bounds.minX - padding,
    minY: bounds.minY - padding,
    maxX: bounds.maxX + padding,
    maxY: bounds.maxY + padding,
  };
}
