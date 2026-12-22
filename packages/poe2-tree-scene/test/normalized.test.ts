/** The scene and the hub of a tree as tree-core's GGG adapter gives it. */

import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { describe, expect, it } from 'vitest';
import { buildScene, computeCentreLayout, project } from '../src/index.js';

const DEG = Math.PI / 180;

/** A miniature GGG export with real-world values: the Ranger start node sits where the live 0_5 data puts it (1308.1, -3294.7), so the derived ring rotation must come out to the verified 21.7°. */
function fixture(): GggTreeJson {
  return {
    groups: {
      '1': { x: 1308.1, y: -3294.7, orbits: [0], nodes: [50459] },
      '3': { x: 0, y: 0, orbits: [0, 1], nodes: [16] },
    },
    nodes: {
      '50459': { skill: 50459, group: 1, x: 1308.1, y: -3294.7, name: 'RANGER', classStartIndex: [0] },
      '16': { skill: 16, group: 3, orbit: 1, orbitIndex: 6, x: 15451.7, y: 1623.2, name: 'Pathfinder', ascendancyId: 'Ranger3', isAscendancyStart: true },
    },
    classes: [
      { name: 'Ranger', base_str: 7, base_dex: 15, base_int: 7, ascendancies: [{ id: 'Ranger3', name: 'Pathfinder', offsetX: 100, offsetY: 200 }] },
      // No start node in the export.
      { name: 'Sorceress', base_str: 7, base_dex: 7, base_int: 15, ascendancies: [] },
    ],
    min_x: -100,
    min_y: -200,
    max_x: 300,
    max_y: 400,
  };
}

describe('computeCentreLayout', () => {
  const data = normalizeGggTree(fixture(), '0_5');
  const layout = computeCentreLayout(data);

  it('places the hub at the origin with the inner radius and ring sizes', () => {
    expect(layout.centre).toEqual({ x: 0, y: 0 });
    expect(layout.innerRadius).toBe(130);
    // world radius = native layer width (each layer drawn at 2*width centred)
    expect(layout.ring.frameRadius).toBe(2000);
    expect(layout.ring.activeRadius).toBe(2000);
    expect(layout.ring.artRadius).toBe(1500);
  });

  it('gives the visible frame inside the ring sprites, the portrait edge within its band', () => {
    const { rim, ring } = layout;

    expect(rim.inner).toBeLessThan(ring.artRadius);
    expect(rim.outer).toBeGreaterThan(ring.artRadius);
    expect(rim.socketReach).toBeGreaterThan(rim.outer);
    expect(rim.socketReach).toBeLessThan(ring.frameRadius);
    expect(rim.socketHalfAngle).toBeGreaterThan(0);
  });

  it('derives the Ranger ring rotation as the verified 21.7°', () => {
    const ranger = layout.classes.find((c) => c.name === 'Ranger');
    expect(ranger).toBeDefined();
    expect((ranger!.ringRotation / DEG) % 360).toBeCloseTo(21.7, 1);
  });

  it('skips classes without a start node', () => {
    expect(layout.classes.map((c) => c.name)).toEqual(['Ranger']);
  });

  it('exposes ascendancy discs as relocatable blocks', () => {
    expect(layout.ascendancies.map((a) => a.id)).toContain('Pathfinder');
  });
});

describe('ascendancy nodes', () => {
  const data = normalizeGggTree(fixture(), '0_5');

  it('tags ascendancy nodes and keeps them off the main screen projection', () => {
    const scene = buildScene(data);
    expect(scene.nodes.find((n) => n.skill === 16)?.ascendancy).toBe('Pathfinder');

    // A huge viewport would otherwise include everything; ascendancy nodes are
    // still excluded (the renderer relocates them into the hub).
    const screen = project(scene, { tx: 0, ty: 0, scale: 1 }, { width: 1e6, height: 1e6 });
    expect(screen.nodes.some((n) => n.skill === 16)).toBe(false);
  });
});
