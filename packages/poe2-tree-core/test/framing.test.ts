import { describe, expect, it } from 'vitest';
import { allocatedBounds, allocatedBoundsWithCentre, buildScene, classBounds, hubBounds, nodeBounds } from '../src/index.js';
import type { Scene, TreeData } from '../src/index.js';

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
