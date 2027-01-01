import { describe, expect, it } from 'vitest';
import { railGeometry } from '../src/railGeometry.js';
import { line } from './scene.js';

const pairs = (values: Float32Array): number[][] => Array.from({ length: values.length / 2 }, (_, i) => [values[i * 2]!, values[i * 2 + 1]!]);

describe('railGeometry', () => {
  it('lays a band over a straight line, two triangles of it', () => {
    const { positions, uvs, indices } = railGeometry([line(1, 2)], 10);

    expect(pairs(positions).map((point) => point.map((value) => value + 0))).toEqual([[0, -5], [0, 5], [100, -5], [100, 5]]);
    expect(pairs(uvs)).toEqual([[0.5, 0], [0.5, 1], [0.5, 0], [0.5, 1]]);
    expect([...indices]).toEqual([0, 1, 2, 2, 1, 3]);
  });

  it('bends it along an arc, the top of the picture outside, whichever way the arc runs', () => {
    const arc = { cx: 10, cy: 20, radius: 100, startAngle: 3, endAngle: -3, clockwise: false, orbit: 2 };
    const forth = railGeometry([line(1, 2, { kind: 'arc', arc })], 10);
    const back = railGeometry([line(1, 2, { kind: 'arc', arc: { ...arc, startAngle: -3, endAngle: 3, clockwise: true } })], 10);
    const distances = pairs(forth.positions).map(([x, y]) => Math.round(Math.hypot(x! - 10, y! - 20)));

    expect(back).toEqual(forth);
    expect(new Set(distances.filter((_, index) => index % 2 === 0))).toEqual(new Set([105]));
    expect(new Set(distances.filter((_, index) => index % 2 === 1))).toEqual(new Set([95]));
    // The short way from 3 to -3 radians, over the angle pi.
    expect(Math.max(...pairs(forth.positions).map(([x]) => x!))).toBeLessThan(-80);
  });

  it('starts each connection with points of its own', () => {
    expect([...railGeometry([line(1, 2), line(2, 3)], 10).indices]).toEqual([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  });
});
