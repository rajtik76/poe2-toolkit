import { effectKeyFor, frameKeyFor, iconKeyFor } from '@poe2-toolkit/tree-react';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import type { PlacedEffect, PlacedNode } from '@poe2-toolkit/tree-scene';
import type { StripImage } from '../inspector/ImageStrip';

/**
 * The sprites TreeView draws for a node, cut from the atlases tree-extractor packed: its icon, its frame unallocated
 * and allocated, and its background pattern when it has one. The keys are tree-react's, the rects the manifest's;
 * a key the atlases lack is left out.
 */
export function nodeSprites(
  node: PlacedNode,
  effect: PlacedEffect | undefined,
  resources: RenderResources,
  atlasUrl: (atlas: string) => string,
): StripImage[] {
  const keys = [
    iconKeyFor(node.kind, node.icon),
    frameKeyFor(node.kind, false),
    frameKeyFor(node.kind, true),
    effect && effectKeyFor(effect.patternKey),
  ];

  return keys.flatMap((key) => {
    const frame = key ? resources.manifest.frames[key] : undefined;

    if (!key || !frame) {
      return [];
    }

    const atlas = resources.atlases[frame.atlas] as { width?: number; height?: number } | undefined;

    return [
      {
        name: key,
        src: atlasUrl(frame.atlas),
        crop: { x: frame.x, y: frame.y, w: frame.w, h: frame.h, width: atlas?.width ?? 0, height: atlas?.height ?? 0 },
      },
    ];
  });
}
