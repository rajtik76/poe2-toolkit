/**
 * Names of the centre art tree-extractor writes (`centre/<name>.png`): a portrait per class and per released
 * ascendancy, and the hub's two ring sprites. The extractor names its files with these, so a consumer and the
 * extractor can't drift apart.
 */

import type { TreeData } from './types.js';

/** The hub's ring sprites: the static ornate frame and the gold ring turned onto the active class. */
export const HUB_RING_ART = { static: 'ring-static', active: 'ring-active' } as const;

/** File name of a class's portrait. */
export function classPortraitArt(className: string): string {
  return `portrait-${className.toLowerCase()}`;
}

/** File name of an ascendancy's portrait, from its display name. */
export function ascendancyPortraitArt(ascendancyName: string): string {
  const slug = ascendancyName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  return `ascendancy-${slug}`;
}

/** The three images a hub shows, by their names in tree-extractor's `centre/`. */
export interface HubArt {
  portrait: string;
  ringStatic: string;
  ringActive: string;
}

/**
 * The centre art a build shows: its ascendancy's portrait, or its class's when it has no ascendancy (or one the
 * class does not have), and the two rings. Null for a class the data does not have.
 *
 * @param ascendancy - The build's ascendancy key, {@link AscendancyDef.id}.
 */
export function hubArt(data: TreeData, classId: number, ascendancy?: string): HubArt | null {
  const cls = data.classes.find((candidate) => candidate.id === classId);

  if (!cls) {
    return null;
  }

  const asc = ascendancy === undefined ? undefined : cls.ascendancies.find((candidate) => candidate.id === ascendancy);

  return {
    portrait: asc ? ascendancyPortraitArt(asc.name) : classPortraitArt(cls.name),
    ringStatic: HUB_RING_ART.static,
    ringActive: HUB_RING_ART.active,
  };
}
