import { atlasOptionKeyFor, effectKeyFor, frameKeyFor, iconKeyFor, questRewardFrameKeyFor, questRewardIconKeyFor, questRewardNumberKeyFor } from '@poe2-toolkit/tree-react';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import type { PlacedEffect, PlacedNode, PlacedQuestReward } from '@poe2-toolkit/tree-scene';
import type { StripImage } from '../inspector/ImageStrip';

/**
 * The sprites TreeView draws for a node, cut from the atlases tree-extractor packed: its icon, its frame unallocated
 * and allocated, the number of its picked option on the Atlas, and its background pattern when it has one. The keys are tree-react's, the rects the manifest's;
 * a key the atlases lack is left out.
 */
export function nodeSprites(
  node: PlacedNode,
  effect: PlacedEffect | undefined,
  resources: RenderResources,
  atlasUrl: (atlas: string) => string,
): StripImage[] {
  return cutSprites(
    [iconKeyFor(node.kind, node.icon), frameKeyFor(node.kind, false), frameKeyFor(node.kind, true), node.option && atlasOptionKeyFor(node.option.number), effect && effectKeyFor(effect.patternKey)],
    resources,
    atlasUrl,
  );
}

/** The sprites TreeView draws a quest reward with as the build has it: its frame, its icon and the number of its pick. */
export function questRewardSprites(
  { icon, taken, hasChoices, number }: PlacedQuestReward,
  resources: RenderResources,
  atlasUrl: (atlas: string) => string,
): StripImage[] {
  return cutSprites(
    [questRewardFrameKeyFor(hasChoices, taken), questRewardIconKeyFor(icon, taken), number === undefined ? undefined : questRewardNumberKeyFor(number)],
    resources,
    atlasUrl,
  );
}

/** The sprites of the keys the atlases have. */
export function cutSprites(keys: readonly (string | null | undefined)[], resources: RenderResources, atlasUrl: (atlas: string) => string): StripImage[] {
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
