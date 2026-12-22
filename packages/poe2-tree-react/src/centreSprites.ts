import type { HubArt } from '@poe2-toolkit/tree-scene';
import type { CentreSprites } from './types.js';

/**
 * TreeView's `centreSprites` for the hub a build shows (tree-core's `hubArt`), each image whole. `url` turns an image's
 * name in tree-extractor's `centre/` into the address the app serves it from, extension included.
 */
export function centreSprites(art: HubArt, url: (name: string) => string): CentreSprites {
  return {
    portrait: { url: url(art.portrait) },
    ringStatic: { url: url(art.ringStatic) },
    ringActive: { url: url(art.ringActive) },
  };
}
