import { ATLAS_COUNTER_KEY, atlasRootKeyFor } from '@poe2-toolkit/tree-react';
import type { RenderResources } from '@poe2-toolkit/tree-react';
import type { StripImage } from '../inspector/ImageStrip';
import { cutSprites } from '../tree/nodeSprites';

/** tree-extractor's key of a tree's button in the panel that switches them. */
const panelKey = (tree: string): string => `atlasPanel:${tree}`;

export function atlasPanelSprite(tree: string, resources: RenderResources, atlasUrl: (atlas: string) => string): StripImage | undefined {
  return cutSprites([panelKey(tree)], resources, atlasUrl)[0];
}

/** What a tree's screen is drawn with besides its nodes: the root, the counter, its button, and the background. */
export function atlasScreenImages(tree: string, resources: RenderResources, atlasUrl: (atlas: string) => string, background: string): StripImage[] {
  return [
    ...cutSprites([atlasRootKeyFor(tree), ATLAS_COUNTER_KEY, panelKey(tree)], resources, atlasUrl),
    { name: `backgrounds/${tree}.png`, src: background },
  ];
}
