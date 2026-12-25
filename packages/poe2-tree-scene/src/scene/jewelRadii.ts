/** Places the circles of the socketed jewels and finds the nodes inside them. */

import { jewelRadius } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, JewelInfo, PassiveNode, TreeData } from '@poe2-toolkit/tree-core';

import { nodePosition } from '../geometry/orbit.js';
import type { PlacedJewelRadius } from '../types.js';

/** A jewel in a socket the build has not allocated does nothing, so it draws no circle. */
export function placeJewelRadii(data: TreeData, passives: readonly PassiveNode[], allocation: BuildAllocation | undefined): PlacedJewelRadius[] {
  return passives.flatMap(({ skill, kind, allocated, visible, jewel }) => {
    const placed = jewel && kind === 'jewel' && allocated && visible ? placeRadius(data, passives, skill, jewel, allocation) : null;

    return placed ? [placed] : [];
  });
}

function placeRadius(
  data: TreeData,
  passives: readonly PassiveNode[],
  socket: number,
  jewel: JewelInfo,
  allocation: BuildAllocation | undefined,
): PlacedJewelRadius | null {
  const extent = jewelRadius(data, jewel, allocation);

  if (!extent) {
    return null;
  }

  const { radius, innerRadius, art } = extent;
  const middle = extent.keystone ?? socket;
  const centre = nodePosition(data, middle);
  const inside = ({ skill, kind, node, visible }: PassiveNode): boolean => {
    if (!visible || skill === middle || kind === 'mastery' || node.ascendancyName) {
      return false;
    }

    const position = nodePosition(data, skill);
    const distance = Math.hypot(position.x - centre.x, position.y - centre.y);

    return distance <= radius && distance >= (innerRadius ?? 0);
  };

  return {
    skill: socket,
    ...centre,
    radius,
    ...(innerRadius !== undefined ? { innerRadius } : {}),
    nodes: passives.filter(inside).map(({ skill }) => skill),
    art,
  };
}
