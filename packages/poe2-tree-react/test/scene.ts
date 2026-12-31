import type { JewelInfo, PlacedNode, PlacedQuestReward, Scene } from '@poe2-toolkit/tree-scene';

export function placedNode(over: Partial<PlacedNode> & Pick<PlacedNode, 'skill'>): PlacedNode {
  return { x: 0, y: 0, kind: 'normal', icon: '', iconSize: 40, frameSize: 0, radius: 20, allocated: false, ...over };
}

export function placedReward(over: Partial<PlacedQuestReward> & Pick<PlacedQuestReward, 'skill'>): PlacedQuestReward {
  return { x: 0, y: 0, icon: 'Art/Wolf', iconSize: 120, frameSize: 180, radius: 90, taken: false, hasChoices: false, numberSize: 100, ...over };
}

export function jewelInfo(over: Partial<JewelInfo> = {}): JewelInfo {
  return { name: 'Jewel', rarity: 'NORMAL', base: 'Metadata/Items/Jewels/JewelStr', mods: [], ...over };
}

/** The circle of a jewel in socket `skill`, at the origin. */
export function jewelCircle(over: Partial<Scene['jewelRadii'][number]> & { skill: number }): Scene['jewelRadii'][number] {
  return { x: 0, y: 0, radius: 840, nodes: [], art: { circles: ['Art/C1', 'Art/C2'], inverse: ['Art/I1', 'Art/I2'] }, ...over };
}

type Connection = Scene['connections'][number];

/** A straight rail from `from` to `to`, unlit unless `over` says so. */
export function line(from: number, to: number, over: Partial<Connection> = {}): Connection {
  return { from, to, kind: 'line', a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, active: false, ...over };
}

/** The Deadeye disc, anchored at (5000, 5000) and so moved by (-5000, -5000) into the hub. */
export const DEADEYE = {
  id: 'Deadeye',
  name: 'Deadeye',
  internalId: 'Ranger1',
  image: '',
  worldAnchor: { x: 5000, y: 5000 },
  size: { width: 1500, height: 1500 },
};

export function makeScene(over: Partial<Pick<Scene, 'nodes' | 'connections' | 'masteryEffects' | 'jewelRadii' | 'questRewards'>> & { classes?: Scene['centre']['classes']; ascendancies?: Scene['centre']['ascendancies'] } = {}): Scene {
  const mainBounds = { minX: 0, minY: 0, maxX: 1000, maxY: 500 };

  return {
    nodes: over.nodes ?? [],
    connections: over.connections ?? [],
    masteryEffects: over.masteryEffects ?? [],
    jewelRadii: over.jewelRadii ?? [],
    questRewards: over.questRewards ?? [],
    bounds: mainBounds,
    mainBounds,
    centre: {
      centre: { x: 0, y: 0 },
      innerRadius: 100,
      ring: { artRadius: 1000, activeRadius: 1100, frameRadius: 1200 },
      rim: { inner: 900, outer: 1050, socketReach: 1150, socketHalfAngle: 0.15 },
      classes: over.classes ?? [],
      ascendancies: over.ascendancies ?? [],
    },
  };
}
