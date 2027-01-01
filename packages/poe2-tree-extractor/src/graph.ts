/** What every passive tree takes from its `.psg` graph: where a node sits, what it links to and how an edge bends. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

import type { ExportEdge, ExportGroup, ExportNode } from './buildTree.js';
import { parsePsg } from './psg.js';
import type { Psg, PsgNode } from './psg.js';

// Orbit radii derived from the live tree (zero spread per orbit; angle formula
// matched 5150/5150 baked positions). Index = orbit.
const ORBIT_RADII = [0, 82, 164, 334, 488, 657, 839, 250, 1076, 1320];

/** The int32 the `.psg` writes as a per-edge orbit when the edge is a straight line. */
const LINE_SENTINEL = 2147483647;

export function orbitPosition(psg: Psg, node: { group: number; orbit: number; orbitIndex: number }): { x: number; y: number } {
  const group = psg.groups[node.group];

  if (!group) {
    return { x: 0, y: 0 };
  }

  const radius = ORBIT_RADII[node.orbit] ?? 0;
  const segments = psg.passivesPerOrbit[node.orbit] || 1;
  const angle = (2 * Math.PI * node.orbitIndex) / segments;

  return { x: group.x + radius * Math.sin(angle), y: group.y - radius * Math.cos(angle) };
}

/** Centre of the radius-`R` circle through `a` and `b` on the side picked by `side`; null when none exists (then it's a line). */
export function arcCentre(
  a: { x: number; y: number },
  b: { x: number; y: number },
  radius: number,
  side: number,
): { x: number; y: number } | null {
  if (radius <= 0) {
    return null;
  }

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);

  if (dist === 0 || dist > 2 * radius) {
    return null;
  }

  const half = Math.sqrt(radius * radius - (dist / 2) ** 2);
  const sign = side < 0 ? -1 : 1;

  // Handedness matches PoB's `BuildConnector`; the mirror bows every arc the wrong way.
  return { x: (a.x + b.x) / 2 + (sign * half * dy) / dist, y: (a.y + b.y) / 2 - (sign * half * dx) / dist };
}

/**
 * Arc centre for one directed `.psg` edge, or null for a straight line (as PoB's `BuildConnector`):
 *  - sentinel orbit -> line;
 *  - `0` -> ring arc for a same-group same-orbit pair (centred on the group), else a spoke (line);
 *  - `±N` -> curved connector between ANY two nodes, radius `ORBIT_RADII[N]`, the sign picks the bow side.
 */
export function edgeArcCentre(psg: Psg, owner: PsgNode, other: PsgNode | undefined, orbit: number): { x: number; y: number } | null {
  const group = psg.groups[owner.group];

  if (!group || !other || orbit === LINE_SENTINEL) {
    return null;
  }

  if (orbit === 0) {
    if (other.group === owner.group && other.orbit === owner.orbit && owner.orbit > 0) {
      return { x: group.x, y: group.y };
    }

    return null;
  }

  const radius = ORBIT_RADII[Math.abs(orbit)] ?? 0;

  return arcCentre(orbitPosition(psg, owner), orbitPosition(psg, other), radius, Math.sign(orbit));
}

/** {@link orbitPosition} as the export writes it, to three decimals. */
export function placeOf(psg: Psg, node: PsgNode): { x: number; y: number } {
  const { x, y } = orbitPosition(psg, node);

  return { x: Number(x.toFixed(3)), y: Number(y.toFixed(3)) };
}

/** @throws when the source does not have the graph. */
export async function readPsg(source: GgpkSource, path: string): Promise<Psg> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`passive skill graph not found: ${path}`);
  }

  return parsePsg(bytes);
}

export interface GraphLinks {
  /** Neighbours both ways: the `.psg` stores each edge once, directed. */
  adjacency: Map<number, Set<number>>;
  /** The raw direction, the nodes that point INTO a given node: that is what activates a mastery. */
  incoming: Map<number, Set<number>>;
  /** The edges that bend. The centre is resolved here so the renderer just sweeps the short way A->B. */
  edges: ExportEdge[];
}

/** The links between the nodes of `kept`. */
export function linkNodes(psg: Psg, kept: ReadonlySet<number>): GraphLinks {
  const adjacency = new Map<number, Set<number>>();
  const incoming = new Map<number, Set<number>>();
  const edges: ExportEdge[] = [];
  const byId = new Map(psg.nodes.map((node) => [node.skillId, node]));
  const add = (links: Map<number, Set<number>>, from: number, to: number): void => {
    links.set(from, (links.get(from) ?? new Set()).add(to));
  };

  for (const node of psg.nodes) {
    if (!kept.has(node.skillId)) {
      continue;
    }

    for (const target of node.connections) {
      if (!kept.has(target.id)) {
        continue;
      }

      add(adjacency, node.skillId, target.id);
      add(adjacency, target.id, node.skillId);
      add(incoming, target.id, node.skillId);

      const centre = edgeArcCentre(psg, node, byId.get(target.id), target.orbit);

      if (centre) {
        edges.push({
          from: node.skillId,
          to: target.id,
          orbit: Math.abs(target.orbit),
          orbitX: Number(centre.x.toFixed(3)),
          orbitY: Number(centre.y.toFixed(3)),
        });
      }
    }
  }

  return { adjacency, incoming, edges };
}

/**
 * The groups of the exported `nodes`, each with those alone. One left with none (an unreleased ascendancy's cluster) is
 * dropped, so every group key is backed by a node.
 */
export function groupsOf(psg: Psg, nodes: Readonly<Record<number, ExportNode>>): Record<number, ExportGroup> {
  const groups: Record<number, ExportGroup> = {};

  psg.groups.forEach((group, index) => {
    const members = group.nodes.filter((id) => nodes[id]);

    if (!members.length) {
      return;
    }

    const orbits = new Set<number>(members.map((id) => nodes[id]!.orbit!));

    groups[index] = {
      x: Number(group.x.toFixed(3)),
      y: Number(group.y.toFixed(3)),
      orbits: [...orbits].sort((a, b) => a - b),
      nodes: members,
      flag: group.flag,
      unknown1: group.unknown1,
    };
  });

  return groups;
}

/** The extent of the nodes that have a place: an override's node has none. */
export function extentOf(nodes: readonly ExportNode[]): { min_x: number; min_y: number; max_x: number; max_y: number } {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

  for (const { x, y } of nodes) {
    if (x === undefined || y === undefined) {
      continue;
    }

    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }

  return { min_x: Math.round(minX), min_y: Math.round(minY), max_x: Math.round(maxX), max_y: Math.round(maxY) };
}
