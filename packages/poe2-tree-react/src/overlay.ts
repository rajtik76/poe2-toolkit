import { ascendancyDiscOwner, ascendancyOffset } from '@poe2-toolkit/tree-scene';
import type { Scene, Viewport } from '@poe2-toolkit/tree-scene';
import type { Graphics } from 'pixi.js';
import { addConnPaths } from './sceneGraph.js';
import { EDGE_OVERLAY_CORE_WIDTH, EDGE_OVERLAY_GLOW_WIDTH, outlineBase, previewLayers } from './sceneStyle.js';
import type { AllocationPreview, EdgeOverlay, ResolvedTreeColors } from './types.js';
import { edgeKey } from './viewport.js';

/** What the overlay shows on top of the scene graph. */
export interface OverlayState {
  scene: Scene;
  viewport: Viewport;
  hover: number | null;
  preview: AllocationPreview | null;
  edgeOverlays: EdgeOverlay[] | null;
  activeAscendancy: string | undefined;
  colors: ResolvedTreeColors;
}

/** Redraws the overlay. World space, so widths are divided by the viewport scale to keep a constant on-screen thickness. */
export function drawOverlay(g: Graphics, state: OverlayState): void {
  const { scene, viewport, hover, preview, edgeOverlays, activeAscendancy, colors } = state;

  g.clear();

  // The active ascendancy's overlay must carry the same relocation offset as its nodes.
  const ascOffset = ascendancyOffset(scene, activeAscendancy);
  const discOwner = ascendancyDiscOwner(scene, activeAscendancy);
  const offsetFor = (ascendancy?: string): [number, number] =>
    ascOffset && ascendancy && ascendancy === discOwner ? [ascOffset.x, ascOffset.y] : [0, 0];

  for (const overlay of edgeOverlays ?? []) {
    if (overlay.edges.size === 0) {
      continue;
    }

    for (const conn of scene.connections) {
      if (!overlay.edges.has(edgeKey(conn.from, conn.to)) || (!conn.active && !overlay.includeInactive)) {
        continue;
      }

      const [ox, oy] = offsetFor(conn.ascendancy);
      addConnPaths(g, [conn], ox, oy);
      g.stroke({ width: EDGE_OVERLAY_GLOW_WIDTH, color: overlay.color, alpha: 0.3, cap: 'round' });
      addConnPaths(g, [conn], ox, oy);
      g.stroke({ width: EDGE_OVERLAY_CORE_WIDTH, color: overlay.color, alpha: 0.95, cap: 'round' });
    }
  }

  for (const { stroke, edges, between, rings } of preview ? previewLayers(preview, viewport.scale, colors) : []) {
    for (const conn of scene.connections) {
      const painted = edges ? edges.has(edgeKey(conn.from, conn.to)) : !!between?.has(conn.from) && between.has(conn.to);

      // A removal only cuts lit rails: never paint a dim connector in the removal colour.
      if (!painted || (stroke.remove && !conn.active)) {
        continue;
      }

      const [ox, oy] = offsetFor(conn.ascendancy);
      addConnPaths(g, [conn], ox, oy);
      g.stroke({ width: stroke.glowWidth, color: stroke.color, alpha: stroke.glowAlpha, cap: 'round' });
      addConnPaths(g, [conn], ox, oy);
      g.stroke({ width: stroke.coreWidth, color: stroke.color, alpha: stroke.coreAlpha, cap: 'round' });
    }

    // Ring the layer's nodes, so a lone tip with no painted rail still previews 1:1.
    for (const node of scene.nodes) {
      if (!rings.has(node.skill)) {
        continue;
      }

      const [ox, oy] = offsetFor(node.ascendancy);
      g.circle(node.x + ox, node.y + oy, node.radius * 0.92);
      g.stroke({ width: stroke.coreWidth, color: stroke.color, alpha: stroke.coreAlpha });
    }
  }

  if (hover === null) {
    return;
  }

  const node = scene.nodes.find((candidate) => candidate.skill === hover && candidate.kind !== 'mastery');
  const hovered = node ?? scene.questRewards.find((reward) => reward.skill === hover);

  if (hovered) {
    const [ox, oy] = offsetFor(node?.ascendancy);
    const px = (value: number): number => value / viewport.scale;
    g.circle(hovered.x + ox, hovered.y + oy, outlineBase(hovered) + px(3)).stroke({ width: px(2), color: 0xffffff });
  }
}
