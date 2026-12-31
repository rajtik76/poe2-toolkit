import { describe, expect, it } from 'vitest';
import { nodeAt, project, projectPoint, screenToWorld } from '../src/index.js';
import type { Scene, Viewport } from '../src/index.js';

const viewport: Viewport = { tx: 100, ty: 50, scale: 2 };

describe('projectPoint / screenToWorld', () => {
  it('projects world to screen and back', () => {
    const screen = projectPoint(viewport, { x: 10, y: 20 });
    expect(screen).toEqual({ x: 120, y: 90 });
    expect(screenToWorld(viewport, 120, 90)).toEqual({ x: 10, y: 20 });
  });
});

const ART: Scene['jewelRadii'][number]['art'] = { circles: ['C1', 'C2'], inverse: ['I1', 'I2'] };

function scene(): Scene {
  return {
    nodes: [
      { skill: 1, x: 0, y: 0, kind: 'normal', icon: 'a', iconSize: 37, frameSize: 54, radius: 27, allocated: true },
      // far off-screen - should be culled
      { skill: 2, x: 100000, y: 100000, kind: 'normal', icon: 'b', iconSize: 37, frameSize: 54, radius: 27, allocated: false },
    ],
    connections: [{ from: 1, to: 2, kind: 'line', a: { x: 0, y: 0 }, b: { x: 100000, y: 100000 }, active: false }],
    masteryEffects: [{ skill: 1, x: 0, y: 0, size: 380, patternKey: 'p', active: true }],
    jewelRadii: [
      { skill: 1, x: 0, y: 0, radius: 798, innerRadius: 546, nodes: [2], art: ART },
      { skill: 3, x: 10, y: 0, radius: 840, nodes: [], art: ART },
      { skill: 2, x: 100000, y: 100000, radius: 840, nodes: [], art: ART },
    ],
    questRewards: [],
    centre: { centre: { x: 0, y: 0 }, innerRadius: 130, ring: { artRadius: 0, activeRadius: 0, frameRadius: 0 }, rim: { inner: 0, outer: 0, socketReach: 0, socketHalfAngle: 0 }, classes: [], ascendancies: [] },
    bounds: { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 },
    mainBounds: { minX: -1000, minY: -1000, maxX: 1000, maxY: 1000 },
  };
}

describe('project', () => {
  const screen = project(scene(), viewport, { width: 800, height: 600 });

  it('projects sizes by scale and carries the scale through', () => {
    expect(screen.scale).toBe(2);
    const n1 = screen.nodes.find((n) => n.skill === 1);
    expect(n1).toMatchObject({ x: 100, y: 50, iconSize: 74, frameSize: 108, radius: 54 });
  });

  it('culls nodes outside the viewport', () => {
    expect(screen.nodes.map((n) => n.skill)).toEqual([1]);
  });

  it('projects effect placements', () => {
    expect(screen.masteryEffects[0]).toMatchObject({ skill: 1, x: 100, y: 50, size: 760 });
  });
});

describe('project, jewel circles', () => {
  it('projects the circles in view, both edges of a ring', () => {
    expect(project(scene(), viewport, { width: 800, height: 600 }).jewelRadii).toEqual([
      { skill: 1, x: 100, y: 50, radius: 1596, innerRadius: 1092, nodes: [2], art: ART },
      { skill: 3, x: 120, y: 50, radius: 1680, nodes: [], art: ART },
    ]);
  });
});

describe('nodeAt', () => {
  const s = scene();

  it('returns the node whose footprint contains the pixel', () => {
    // node 1 is at world (0,0); screen origin maps there at (100,50)
    expect(nodeAt(s, viewport, 100, 50)).toBe(1);
    // 20px away on screen = 10 world units, still inside radius 27
    expect(nodeAt(s, viewport, 120, 50)).toBe(1);
  });

  it('returns null when no node is under the pixel', () => {
    expect(nodeAt(s, viewport, 500, 500)).toBeNull();
  });

  it('never matches a mastery node despite its large footprint', () => {
    const withMastery: Scene = {
      ...s,
      nodes: [{ skill: 9, x: 0, y: 0, kind: 'mastery', icon: 'm', iconSize: 760, frameSize: 0, radius: 380, allocated: false }],
    };
    // Directly over the mastery's centre - still no hit.
    expect(nodeAt(withMastery, viewport, 100, 50)).toBeNull();
  });
});

describe('project: what reaches the screen', () => {
  const size = { width: 800, height: 600 };
  const base = scene();
  const jewel = { name: 'Ruby', rarity: 'RARE', base: 'Metadata/Items/Jewels/JewelStr', mods: ['+10 to Strength'] };

  function projected(over: Partial<Scene>) {
    return project({ ...base, nodes: [], connections: [], masteryEffects: [], ...over }, viewport, size);
  }

  it('leaves ascendancy nodes to the renderer', () => {
    const screen = projected({ nodes: [{ ...base.nodes[0]!, ascendancy: 'Lich' }] });

    expect(screen.nodes).toEqual([]);
  });

  it('drops a node that would be smaller than half a pixel', () => {
    const screen = projected({
      nodes: [
        { ...base.nodes[0]!, skill: 1, radius: 0.1 },
        { ...base.nodes[0]!, skill: 2, radius: 0.5 },
      ],
    });

    expect(screen.nodes.map((n) => n.skill)).toEqual([2]);
  });

  it('carries the weapon set and the socketed jewel of a node', () => {
    const screen = projected({
      nodes: [
        { ...base.nodes[0]!, skill: 1, weaponSet: 2 },
        { ...base.nodes[0]!, skill: 2, kind: 'jewel', jewel },
        { ...base.nodes[0]!, skill: 3 },
      ],
    });

    expect(screen.nodes[0]).toMatchObject({ skill: 1, weaponSet: 2 });
    expect(screen.nodes[0]).not.toHaveProperty('jewel');
    expect(screen.nodes[1]).toMatchObject({ skill: 2, jewel });
    expect(screen.nodes[1]).not.toHaveProperty('weaponSet');
    expect(screen.nodes[2]).not.toHaveProperty('weaponSet');
    expect(screen.nodes[2]).not.toHaveProperty('jewel');
  });

  it('skips ascendancy edges and edges that miss the viewport on either axis', () => {
    const edge = base.connections[0]!;
    const screen = projected({
      connections: [
        { ...edge, from: 1, to: 2, a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, ascendancy: 'Lich' },
        // entirely right of the view (world x -50..350)
        { ...edge, from: 3, to: 4, a: { x: 1000, y: 0 }, b: { x: 1100, y: 0 } },
        // entirely below the view (world y -25..275)
        { ...edge, from: 5, to: 6, a: { x: 0, y: 1000 }, b: { x: 10, y: 1100 } },
        { ...edge, from: 7, to: 8, a: { x: 0, y: 0 }, b: { x: 10, y: 10 } },
      ],
    });

    expect(screen.connections.map((c) => c.from)).toEqual([7]);
  });

  it('projects a line edge with its weapon set', () => {
    const edge = base.connections[0]!;
    const screen = projected({
      connections: [{ ...edge, a: { x: 0, y: 0 }, b: { x: 10, y: 10 }, weaponSet: 3, active: true }],
    });

    expect(screen.connections).toEqual([
      { from: 1, to: 2, kind: 'line', a: { x: 100, y: 50 }, b: { x: 120, y: 70 }, active: true, weaponSet: 3 },
    ]);
  });

  it('projects an arc edge: centre and radius by the viewport, angles untouched', () => {
    const edge = base.connections[0]!;
    const arc = { cx: 10, cy: 20, radius: 30, startAngle: 0.5, endAngle: 1.5, clockwise: true, orbit: 2 };
    const screen = projected({
      connections: [
        { ...edge, kind: 'arc', a: { x: 0, y: 0 }, b: { x: 10, y: 10 }, arc, weaponSet: 1 },
        { ...edge, from: 3, to: 4, kind: 'arc', a: { x: 0, y: 0 }, b: { x: 10, y: 10 }, arc },
      ],
    });

    expect(screen.connections[0]).toEqual({
      from: 1,
      to: 2,
      kind: 'arc',
      a: { x: 100, y: 50 },
      b: { x: 120, y: 70 },
      active: false,
      weaponSet: 1,
      arc: { cx: 120, cy: 90, radius: 60, startAngle: 0.5, endAngle: 1.5, clockwise: true, orbit: 2 },
    });
    expect(screen.connections[1]).not.toHaveProperty('weaponSet');
  });

  it('draws an arc edge without arc data as a straight line', () => {
    const edge = base.connections[0]!;
    const screen = projected({ connections: [{ ...edge, kind: 'arc', a: { x: 0, y: 0 }, b: { x: 10, y: 10 } }] });

    expect(screen.connections[0]).toMatchObject({ kind: 'line' });
    expect(screen.connections[0]).not.toHaveProperty('arc');
  });

  it('drops a mastery effect that is outside the viewport', () => {
    const screen = projected({
      masteryEffects: [
        { skill: 1, x: 0, y: 0, size: 380, patternKey: 'p', active: true },
        { skill: 2, x: 50000, y: 0, size: 380, patternKey: 'p', active: false },
      ],
    });

    expect(screen.masteryEffects.map((e) => e.skill)).toEqual([1]);
  });
});
