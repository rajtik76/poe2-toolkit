/**
 * Central hub geometry: class portrait, rotating gold ring and ornate frame at the origin. The ring rotation is derived
 * from the class start node's direction: `ringRotation = π/2 + atan2(start.y - centre.y, start.x - centre.x)`.
 */

import type { CentreLayout, ClassAnchor, HubRim, TreeData } from '../types.js';
import { nodePosition } from './orbit.js';

const HALF_PI = Math.PI / 2;

/**
 * The ornate frame as it shows, which the data does not carry. Measured on GGG's static ring sprite (1.0) at its
 * native scale, where a pixel is a world unit: the band's alpha edges, and the extent of the six sockets the class
 * start nodes sit in, along their centre line and at radius 1600.
 */
const HUB_RIM: HubRim = { inner: 1440, outer: 1580, socketReach: 1790, socketHalfAngle: 0.15 };

export function computeCentreLayout(data: TreeData): CentreLayout {
  const first = data.classes[0];
  // Fall back to the origin when there are no classes, so the layout is always well-formed.
  const centre = first ? { x: first.centre.x, y: first.centre.y } : { x: 0, y: 0 };
  const ring = first
    ? {
        artRadius: first.centre.art.width,
        activeRadius: first.centre.active.width,
        frameRadius: first.centre.frame.width,
      }
    : { artRadius: 0, activeRadius: 0, frameRadius: 0 };

  const classes: ClassAnchor[] = [];

  for (const cls of data.classes) {
    if (cls.startNode < 0 || !data.nodes[cls.startNode]) {
      continue;
    }

    // Skip PoE1 placeholder classes (Marauder and Templar in 1.0): they share a start node with a real class but have no ascendancies.
    if (cls.ascendancies.length === 0) {
      continue;
    }

    const start = nodePosition(data, cls.startNode);
    const startAngle = Math.atan2(start.y - centre.y, start.x - centre.x);

    classes.push({
      classId: cls.id,
      name: cls.name,
      startNode: cls.startNode,
      startAngle,
      ringRotation: HALF_PI + startAngle,
    });
  }

  return {
    centre,
    innerRadius: data.constants.centreInnerRadius,
    ring,
    rim: { ...HUB_RIM },
    classes,
    ascendancies: data.classes.flatMap((cls) => cls.ascendancies),
  };
}
