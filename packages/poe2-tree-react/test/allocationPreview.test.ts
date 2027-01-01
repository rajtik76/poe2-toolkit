import { describe, expect, it } from 'vitest';
import { allocationPreview } from '../src/allocationPreview.js';
import { line, makeScene, placedNode } from './scene.js';

/** 1 - 2 - 3 - 4 and 2 - 5, with 1, 2 and 5 allocated. */
const scene = makeScene({
  nodes: [1, 2, 3, 4, 5].map((skill) => placedNode({ skill, allocated: [1, 2, 5].includes(skill) })),
  connections: [line(1, 2), line(3, 2), line(3, 4), line(2, 5)],
});

describe('allocationPreview', () => {
  it('shows nothing for a click that changes nothing', () => {
    expect(allocationPreview(scene, null)).toBeNull();
  });

  it('paints the nodes a click adds and the lines it lights, in the colour of the set it goes into', () => {
    expect(allocationPreview(scene, { add: [3], remove: [], promote: [] })).toEqual({ kind: 'add', nodes: new Set([3]), edges: new Set(['2-3']) });
    expect(allocationPreview(scene, { add: [3], remove: [], promote: [2] }, 1)).toMatchObject({ weaponSet: 1, promotes: new Set([2]) });
  });

  it('keeps the lines to a node the same click drops out of what it lights', () => {
    expect(allocationPreview(scene, { add: [3], remove: [2], promote: [] })).toEqual({ kind: 'add', nodes: new Set([3]), edges: new Set(), removes: new Set([2]) });
  });

  it('leaves out a line between two weapon sets, which stays dark, unless the click turns its end basic', () => {
    const sets = makeScene({
      nodes: [placedNode({ skill: 1, allocated: true }), placedNode({ skill: 2, allocated: true, weaponSet: 2 }), placedNode({ skill: 3 }), placedNode({ skill: 4, allocated: true, weaponSet: 1 })],
      connections: [line(1, 3), line(2, 3), line(3, 4)],
    });
    const edges = (promote: number[], weaponSet?: 1): Set<string> => allocationPreview(sets, { add: [3], remove: [], promote }, weaponSet)!.edges;

    expect(edges([], 1)).toEqual(new Set(['1-3', '3-4']));
    expect(edges([2], 1)).toEqual(new Set(['1-3', '2-3', '3-4']));
    expect(edges([])).toEqual(new Set(['1-3', '2-3', '3-4']));
  });

  it('paints what a click removes', () => {
    expect(allocationPreview(scene, { add: [], remove: [2, 5], promote: [] }, 1)).toEqual({ kind: 'remove', nodes: new Set([2, 5]), edges: new Set(['1-2', '2-5']) });
  });
});
