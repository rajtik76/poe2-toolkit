/** Pure viewport math and hit-testing for {@link TreeView}: no Pixi, DOM or React, so the fiddly parts are unit-testable. */

import type { PlacedNode, Scene, Viewport, WorldRect } from '@poe2-toolkit/tree-scene';
import { ascendancyDiscOwner, ascendancyOffset, nodeAt, screenToWorld } from '@poe2-toolkit/tree-scene';

export const FIT_PADDING = 0.92;

export interface ResolvedZoom {
  maxScale: number;
  minFitFactor: number;
  overscroll: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function worldToScreen(viewport: Viewport, x: number, y: number): { x: number; y: number } {
  return { x: x * viewport.scale + viewport.tx, y: y * viewport.scale + viewport.ty };
}

/** Where `node` is drawn in the world: a node of the active ascendancy disc sits in the hub, shifted like its disc. */
export function nodeWorldPoint(scene: Scene, node: PlacedNode, activeAscendancy: string | undefined): { x: number; y: number } {
  const offset =
    node.ascendancy && node.ascendancy === ascendancyDiscOwner(scene, activeAscendancy)
      ? ascendancyOffset(scene, activeAscendancy)
      : null;

  return { x: node.x + (offset?.x ?? 0), y: node.y + (offset?.y ?? 0) };
}

/** Where `node` is drawn on screen (see `nodeWorldPoint`). */
export function nodeScreenPoint(
  scene: Scene,
  viewport: Viewport,
  node: PlacedNode,
  activeAscendancy: string | undefined,
): { x: number; y: number } {
  const { x, y } = nodeWorldPoint(scene, node, activeAscendancy);

  return worldToScreen(viewport, x, y);
}

export function fitScale(scene: Scene, width: number, height: number): number {
  const { minX, minY, maxX, maxY } = scene.mainBounds;
  const worldWidth = Math.max(1, maxX - minX);
  const worldHeight = Math.max(1, maxY - minY);

  return Math.min(width / worldWidth, height / worldHeight) * FIT_PADDING;
}

/** The first view: the hub, or the whole of an Atlas tree, which has none. */
export function centreViewport(scene: Scene, width: number, height: number): Viewport {
  if (scene.atlas) {
    return viewportForRect(scene.mainBounds, width, height);
  }

  const { centre, ring } = scene.centre;
  const windowRadius = Math.max(ring.artRadius * 1.6, 2000);
  const scale = Math.min(width, height) / (windowRadius * 2);

  return { tx: width / 2 - centre.x * scale, ty: height / 2 - centre.y * scale, scale };
}

export function viewportForRect(rect: WorldRect, width: number, height: number): Viewport {
  const worldWidth = Math.max(1, rect.maxX - rect.minX);
  const worldHeight = Math.max(1, rect.maxY - rect.minY);
  const scale = Math.min(width / worldWidth, height / worldHeight) * FIT_PADDING;
  const cx = (rect.minX + rect.maxX) / 2;
  const cy = (rect.minY + rect.maxY) / 2;

  return { tx: width / 2 - cx * scale, ty: height / 2 - cy * scale, scale };
}

/**
 * Keeps the scale within the limits and the tree within reach: it may be dragged past the edges by `overscroll` of the
 * smaller of the two, and one smaller than the view anywhere inside it.
 */
export function clampViewport(viewport: Viewport, scene: Scene, width: number, height: number, limits: ResolvedZoom): void {
  if (width <= 0 || height <= 0) {
    return;
  }

  viewport.scale = clamp(viewport.scale, fitScale(scene, width, height) * limits.minFitFactor, limits.maxScale);

  const { minX, minY, maxX, maxY } = scene.mainBounds;
  const { scale } = viewport;
  viewport.tx = clampOffset(viewport.tx, minX * scale, maxX * scale, width, limits.overscroll);
  viewport.ty = clampOffset(viewport.ty, minY * scale, maxY * scale, height, limits.overscroll);
}

/** The offset nearest to `offset` on one axis, for a tree from `min` to `max` in a view of `size`, all in pixels. */
function clampOffset(offset: number, min: number, max: number, size: number, overscroll: number): number {
  const slack = size - (max - min);
  const reach = Math.max(Math.min(size, max - min) * overscroll - slack / 2, slack / 2);
  const centred = size / 2 - (min + max) / 2;

  return clamp(offset, centred - reach, centred + reach);
}

/** Hit-test that tries the relocated active ascendancy disc first (translated into the hub), then the main tree. */
export function hitTest(scene: Scene, viewport: Viewport, sx: number, sy: number, activeAscendancy: string | undefined): number | null {
  if (activeAscendancy) {
    const disc = scene.centre.ascendancies.find((a) => a.id === activeAscendancy);

    if (disc) {
      const dx = scene.centre.centre.x - disc.worldAnchor.x;
      const dy = scene.centre.centre.y - disc.worldAnchor.y;
      const owner = disc.replaces ?? disc.id;
      const world = screenToWorld(viewport, sx, sy);
      let best: number | null = null;
      let bestDistSq = Infinity;

      for (const node of scene.nodes) {
        if (node.ascendancy !== owner || node.radius <= 0) {
          continue;
        }

        const ddx = node.x + dx - world.x;
        const ddy = node.y + dy - world.y;
        const distSq = ddx * ddx + ddy * ddy;

        if (distSq <= node.radius * node.radius && distSq < bestDistSq) {
          best = node.skill;
          bestDistSq = distSq;
        }
      }

      if (best !== null) {
        return best;
      }
    }
  }

  return nodeAt(scene, viewport, sx, sy);
}

export function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}
