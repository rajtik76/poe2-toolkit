import { normalizeGggTree } from '@poe2-toolkit/tree-core/ggg';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { describe, expect, it } from 'vitest';
import { allocatedBounds, buildAtlasScene, nodeAt, project } from '../src/index.js';

const art = { root: 'Root', background: 'BG', backgroundSize: 2700, backgroundOffset: { x: 0, y: -710 }, counterOffset: { x: 0, y: 250 } };

/** Breach at (1000, 1000): root 10, a small node 11 above it, a notable 12 and a keystone 13. The general tree has node 2. */
const data = normalizeGggTree({
  classes: [],
  groups: { 0: { x: 0, y: 0 } },
  nodes: {
    1: { skill: 1, group: 0, x: 0, y: 0, out: [2], atlasTree: 'Atlas' },
    2: { skill: 2, group: 0, x: 0, y: -100, atlasTree: 'Atlas' },
    10: { skill: 10, group: 0, x: 1000, y: 1000, out: [11], icon: 'Art/Blank.dds', atlasTree: 'Breach' },
    11: { skill: 11, group: 0, x: 1000, y: 700, out: [12, 13], atlasTree: 'Breach' },
    12: { skill: 12, group: 0, x: 600, y: 500, isNotable: true, atlasTree: 'Breach' },
    13: { skill: 13, group: 0, x: 1400, y: 500, isKeystone: true, icon: 'Art/K.dds', isMultipleChoiceVariant: true, variantEffects: [{ effect: 30 }, { effect: 31 }], atlasTree: 'Breach' },
  },
  skillOverrides: { 30: { skill: 30, name: 'K: A', icon: 'Art/A.dds' }, 31: { skill: 31, name: 'K: B', icon: 'Art/B.dds' } },
  atlasTrees: [{ id: 'Atlas', root: 1, maxPoints: 1, art }, { id: 'Breach', root: 10, maxPoints: 3, art }],
  min_x: 0, min_y: 0, max_x: 0, max_y: 0,
} satisfies GggTreeJson, 'Atlas');

describe('buildAtlasScene', () => {
  it('places one tree alone, in the sizes the game draws it in', () => {
    const { nodes } = buildAtlasScene(data, 'Breach');

    expect(nodes.map(({ skill, iconSize, frameSize, radius, atlasRoot }) => [skill, iconSize, frameSize, radius, atlasRoot])).toEqual([
      [10, 0, 122, 61, 'Breach'], [11, 54, 83, 41.5, undefined], [12, 100, 151, 75.5, undefined], [13, 146, 220, 110, undefined],
    ]);
  });

  it('places the background and the counter from the root, the counter with the points of this tree', () => {
    const { atlas } = buildAtlasScene(data, 'Breach', { allocation: { allocated: [2, 11, 12] } });

    expect(atlas).toEqual({
      id: 'Breach',
      background: { x: 1000, y: 290, size: 2700 },
      counter: { x: 1000, y: 1250, width: 498, height: 127, used: 2, max: 3 },
    });
  });

  it('lights the lines between allocated nodes, the one from the root too', () => {
    const { connections } = buildAtlasScene(data, 'Breach', { allocation: { allocated: [11] } });

    expect(connections.map(({ from, to, active }) => [from, to, active])).toEqual([[10, 11, true], [11, 12, false], [11, 13, false]]);
  });

  it('gives an arc along a ring the orbit of its nodes, which the data writes as 0', () => {
    const ring = { ...data, nodes: { ...data.nodes, 10: { ...data.nodes[10]!, connections: [{ id: 11, arcCentre: { x: 1000, y: 850 }, arcOrbit: 0 }] }, 11: { ...data.nodes[11]!, orbit: 3 } } };
    ring.nodes[10]!.orbit = 3;
    const bent = { ...data, nodes: { ...data.nodes, 10: { ...ring.nodes[10]!, connections: [{ id: 11, arcCentre: { x: 1000, y: 850 }, arcOrbit: 6 }] } } };
    const orbitOf = (tree: typeof data): number | undefined => buildAtlasScene(tree, 'Breach').connections.find(({ to, from }) => from + to === 21)!.arc?.orbit;

    expect([orbitOf(ring), orbitOf(bent)]).toEqual([3, 6]);
  });

  it('bounds the nodes and the counter, not the background', () => {
    const scene = buildAtlasScene(data, 'Breach');

    expect(scene.mainBounds).toEqual({ minX: 524.5, minY: 390, maxX: 1510, maxY: 1313.5 });
    expect(scene.bounds).toEqual(scene.mainBounds);
  });

  it('numbers the option of an allocated node, the first one without a pick, over the icon of the option', () => {
    const keystone = (allocated: number[], variantChoices = {}) => {
      const scene = buildAtlasScene(data, 'Breach', { allocation: { allocated, variantChoices } });
      const { icon, option } = scene.nodes.find(({ skill }) => skill === 13)!;
      const projected = project(scene, { tx: 0, ty: 0, scale: 0.5 }, { width: 2000, height: 2000 }).nodes.find(({ skill }) => skill === 13)!;

      return [icon, option, projected.option];
    };

    expect(keystone([11, 13])).toEqual(['Art/A.dds', { number: 1, size: 100 }, { number: 1, size: 50 }]);
    expect(keystone([11, 13], { 13: 31 })).toEqual(['Art/B.dds', { number: 2, size: 100 }, { number: 2, size: 50 }]);
    expect(keystone([11])).toEqual(['Art/K.dds', undefined, undefined]);
    // A pick left over in a saved allocation.
    expect(keystone([11], { 13: 31 })).toEqual(['Art/K.dds', undefined, undefined]);
  });

  it('takes no hit on the root, nor counts it as allocated in a frame', () => {
    const viewport = { tx: 0, ty: 0, scale: 1 };
    const allocated = buildAtlasScene(data, 'Breach', { allocation: { allocated: [11] } });

    expect([nodeAt(allocated, viewport, 1000, 1000), nodeAt(allocated, viewport, 1000, 700)]).toEqual([null, 11]);
    expect(allocatedBounds(buildAtlasScene(data, 'Breach'))).toBeNull();
    expect(allocatedBounds(allocated)).toEqual({ minX: 958.5, minY: 658.5, maxX: 1041.5, maxY: 741.5 });
  });

  it('projects the background and the counter with the nodes', () => {
    const screen = project(buildAtlasScene(data, 'Breach'), { tx: 10, ty: 20, scale: 0.5 }, { width: 2000, height: 2000 });

    expect(screen.atlas).toEqual({
      id: 'Breach',
      background: { x: 510, y: 165, size: 1350 },
      counter: { x: 510, y: 645, width: 249, height: 63.5, used: 0, max: 3 },
    });
    expect(screen.nodes.find(({ skill }) => skill === 10)).toMatchObject({ atlasRoot: 'Breach' });
  });

  it('fails for a tree the data does not have', () => {
    expect(() => buildAtlasScene(data, 'Temple')).toThrow('no Atlas tree "Temple"');
  });
});
