/** Where the active ascendancy disc is drawn. Its nodes sit far out in world space and are shown shifted into the hub. */

import type { Point } from '@poe2-toolkit/tree-core';
import type { Scene } from '../types.js';

/** The ascendancy whose nodes the active disc shows, as tagged on scene nodes: the replaced one (Abyssal Lich -> Lich) or itself. */
export function ascendancyDiscOwner(scene: Scene, activeAscendancy: string | undefined): string | undefined {
  if (!activeAscendancy) {
    return undefined;
  }

  return scene.centre.ascendancies.find((a) => a.id === activeAscendancy)?.replaces ?? activeAscendancy;
}

/** World offset that relocates the active disc into the hub, or null. Overlays over its nodes must carry the same shift. */
export function ascendancyOffset(scene: Scene, activeAscendancy: string | undefined): Point | null {
  if (!activeAscendancy) {
    return null;
  }

  const disc = scene.centre.ascendancies.find((a) => a.id === activeAscendancy);

  if (!disc) {
    return null;
  }

  return {
    x: scene.centre.centre.x - disc.worldAnchor.x,
    y: scene.centre.centre.y - disc.worldAnchor.y,
  };
}
