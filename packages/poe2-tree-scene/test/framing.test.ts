import type { TreeData } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import { allocatedBounds, allocatedBoundsWithCentre, buildScene, classBounds, hubBounds, nodeBounds } from '../src/index.js';
import type { Scene } from '../src/index.js';

function data(): TreeData {
  return {
    version: '0_5',
    constants: { centreInnerRadius: 130 },
    groups: {
      0: { x: 0, y: 0, orbits: [1], nodes: [1, 2] },
      9: { x: 1000, y: 0, orbits: [1], nodes: [3] },
    },
    nodes: {
      1: { skill: 1, group: 0, orbit: 1, orbitIndex: 0, x: 0, y: -82, connections: [{ id: 2 }], name: '', icon: '', stats: [] },
      2: { skill: 2, group: 0, orbit: 1, orbitIndex: 3, x: 82, y: 0, connections: [{ id: 3 }], name: '', icon: '', stats: [] },
      3: { skill: 3, group: 9, orbit: 1, orbitIndex: 0, x: 1000, y: -82, connections: [], name: '', icon: '', stats: [] },
    },
    classes: [],
    jewelSlots: [],
    bounds: { minX: -100, minY: -100, maxX: 1100, maxY: 100 },
  };
}

describe('allocatedBounds', () => {
  it('returns null when nothing is allocated', () => {
    expect(allocatedBounds(buildScene(data()))).toBeNull();
  });

  it('frames only the allocated main nodes', () => {
    const scene = buildScene(data(), { allocation: { classId: 0, allocated: [3] } });
    const bounds = allocatedBounds(scene);
    // node 3 sits at world x ~ 1000; bounds must hug it, not node 1 near origin.
    expect(bounds).not.toBeNull();
    expect(bounds!.minX).toBeGreaterThan(500);
  });

  it('excludes ascendancy nodes from the allocated frame', () => {
    const withAsc: TreeData = {
      ...data(),
      nodes: { ...data().nodes, 3: { ...data().nodes[3]!, ascendancyName: 'Lich' } },
    };
    const scene = buildScene(withAsc, { allocation: { classId: 0, allocated: [1, 3] } });
    const bounds = allocatedBounds(scene);
    // only node 1 (near origin) counts; the far ascendancy node 3 is excluded.
    expect(bounds!.maxX).toBeLessThan(500);
  });
});

describe('allocatedBoundsWithCentre', () => {
  it('returns null when nothing is allocated', () => {
    expect(allocatedBoundsWithCentre(buildScene(data()))).toBeNull();
  });

  it('grows the allocated frame to keep the centre hub in shot', () => {
    // Node 3 sits far out at world x ~ 1000; allocatedBounds hugs it and leaves
    // the centre (origin) off-screen. With-centre must reach back to the hub.
    const scene = buildScene(data(), { allocation: { classId: 0, allocated: [3] } });
    const tight = allocatedBounds(scene)!;
    const framed = allocatedBoundsWithCentre(scene)!;

    expect(tight.minX).toBeGreaterThan(0);
    expect(framed.minX).toBeLessThanOrEqual(-scene.centre.ring.frameRadius);
    expect(framed.maxX).toBe(tight.maxX);
  });
});

describe('hubBounds', () => {
  it('frames the centre hub with its ring art', () => {
    const scene = buildScene(data());
    const { centre, ring } = scene.centre;

    expect(hubBounds(scene)).toEqual({
      minX: centre.x - ring.frameRadius,
      minY: centre.y - ring.frameRadius,
      maxX: centre.x + ring.frameRadius,
      maxY: centre.y + ring.frameRadius,
    });
  });
});

describe('classBounds', () => {
  it('returns null when the tree has no class anchors', () => {
    const scene: Scene = buildScene(data());
    expect(classBounds(scene, 0)).toBeNull();
  });

  /** Hub at the origin; class 1 looks up (-90°), class 2 down (+90°), class 3 left (180°). */
  function sectors(): Scene {
    const scene = buildScene(data());
    const place = (skill: number, x: number, y: number, over: Partial<Scene['nodes'][number]> = {}) => ({
      ...scene.nodes[0]!,
      skill,
      x,
      y,
      ...over,
    });
    const anchor = (classId: number, startAngle: number) => ({
      classId,
      name: `Class ${classId}`,
      startNode: classId,
      startAngle,
      ringRotation: 0,
    });

    return {
      ...scene,
      nodes: [
        place(1, 0, -500),
        place(2, 10, -300),
        place(3, 0, 500),
        // bearing just past -180°, closest to class 3 only by wrapping around
        place(4, -500, -10),
        // bearing just before +180° on the other side of the seam
        place(5, -500, 10),
        place(6, 0, -900, { ascendancy: 'Lich' }),
        place(7, 0, -700, { radius: 0 }),
      ],
      centre: {
        ...scene.centre,
        centre: { x: 0, y: 0 },
        classes: [anchor(1, -Math.PI / 2), anchor(2, Math.PI / 2), anchor(3, Math.PI), anchor(4, -Math.PI + 0.01)],
      },
    };
  }

  it('gives a class the nodes nearest to its rim direction', () => {
    const scene = sectors();
    const up = classBounds(scene, 1)!;
    const radius = scene.nodes[0]!.radius;

    // nodes 1, 2 and the radius-less node 7 (reach 1) face up; the ascendancy node 6 is left out.
    expect(up).toEqual({ minX: -radius, minY: -700 - 1, maxX: 10 + radius, maxY: -300 + radius });
    expect(classBounds(scene, 2)).toEqual({ minX: -radius, minY: 500 - radius, maxX: radius, maxY: 500 + radius });
  });

  it('measures the bearing around the seam at 180°', () => {
    const scene = sectors();
    const radius = scene.nodes[0]!.radius;

    // node 5 (bearing ~ +178.9°) is nearest to class 3 at +180°, node 4 (~ -178.9°) to class 4 at -179.4°.
    expect(classBounds(scene, 3)).toEqual({ minX: -500 - radius, minY: 10 - radius, maxX: -500 + radius, maxY: 10 + radius });
    expect(classBounds(scene, 4)).toEqual({ minX: -500 - radius, minY: -10 - radius, maxX: -500 + radius, maxY: -10 + radius });
  });

  it('returns null for a class with no nodes in its sector', () => {
    expect(classBounds(sectors(), 99)).toBeNull();
  });
});

describe('nodeBounds', () => {
  it('returns null when none of the ids is in the scene', () => {
    expect(nodeBounds(buildScene(data()), [999])).toBeNull();
    expect(nodeBounds(buildScene(data()), [])).toBeNull();
  });

  it('hugs only the picked nodes, radius included', () => {
    const scene = buildScene(data());
    const node = scene.nodes.find((n) => n.skill === 3)!;

    expect(nodeBounds(scene, [3])).toEqual({
      minX: node.x - node.radius,
      minY: node.y - node.radius,
      maxX: node.x + node.radius,
      maxY: node.y + node.radius,
    });
  });

  it('grows the box by the padding on every side', () => {
    const scene = buildScene(data());
    const tight = nodeBounds(scene, [1, 2])!;

    expect(nodeBounds(scene, new Set([1, 2]), { padding: 50 })).toEqual({
      minX: tight.minX - 50,
      minY: tight.minY - 50,
      maxX: tight.maxX + 50,
      maxY: tight.maxY + 50,
    });
  });

  it('counts the active disc at its hub position and skips every other ascendancy node', () => {
    const scene = buildScene(data());
    const asc = (skill: number, ascendancy: string) => ({ ...scene.nodes.find((n) => n.skill === skill)!, ascendancy });
    const withDiscs: Scene = {
      ...scene,
      nodes: [...scene.nodes.filter((n) => n.skill !== 2 && n.skill !== 3), asc(2, 'Lich'), asc(3, 'Titan')],
      centre: {
        ...scene.centre,
        centre: { x: 0, y: 0 },
        ascendancies: [
          { id: 'Lich', name: 'Lich', internalId: 'Witch1', image: '', worldAnchor: { x: 82, y: 0 }, size: { width: 1500, height: 1500 } },
          { id: 'Titan', name: 'Titan', internalId: 'Warrior1', image: '', worldAnchor: { x: 1000, y: -82 }, size: { width: 1500, height: 1500 } },
        ],
      },
    };

    // Node 2 (Lich, anchored on itself) lands on the hub centre; Titan's node 3 is not active and stays out.
    const bounds = nodeBounds(withDiscs, [2, 3], { ascendancy: 'Lich' })!;
    const reach = withDiscs.nodes.find((n) => n.skill === 2)!.radius;
    expect(bounds).toEqual({ minX: -reach, minY: -reach, maxX: reach, maxY: reach });

    expect(nodeBounds(withDiscs, [2, 3])).toBeNull();
  });
});
