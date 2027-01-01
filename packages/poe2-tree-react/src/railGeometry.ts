import type { Point, Scene } from '@poe2-toolkit/tree-scene';

type Connection = Scene['connections'][number];

/** Vertices, texture coordinates and triangles of one mesh. */
export interface RailGeometry {
  positions: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

/** How far, in world units, the middle of a straight piece may lie off the arc it stands for. */
const ARC_ERROR = 0.25;

/**
 * The bands the cut of a line is stretched along: one of `width` world units over every connection. The top of the
 * picture is the outer side of an arc.
 */
export function railGeometry(connections: readonly Connection[], width: number): RailGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const connection of connections) {
    const first = positions.length / 2;
    const sides = connection.arc ? arcSides(connection.arc, width) : lineSides(connection, width);

    sides.forEach(([outer, inner], index) => {
      positions.push(outer.x, outer.y, inner.x, inner.y);
      // A line is the same all along: one column of the picture does for all of it.
      uvs.push(0.5, 0, 0.5, 1);

      if (index > 0) {
        const at = first + index * 2;
        indices.push(at - 2, at - 1, at, at, at - 1, at + 1);
      }
    });
  }

  return { positions: new Float32Array(positions), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) };
}

function lineSides({ a, b }: Connection, width: number): [Point, Point][] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const nx = ((b.y - a.y) / length) * (width / 2);
  const ny = (-(b.x - a.x) / length) * (width / 2);

  return [a, b].map(({ x, y }) => [{ x: x + nx, y: y + ny }, { x: x - nx, y: y - ny }]);
}

function arcSides({ cx, cy, radius, startAngle, endAngle, clockwise }: NonNullable<Connection['arc']>, width: number): [Point, Point][] {
  // `clockwise` runs toward smaller angles; the band is the same from its other end.
  const [from, to] = clockwise ? [endAngle, startAngle] : [startAngle, endAngle];
  const turn = 2 * Math.PI;
  const sweep = (((to - from) % turn) + turn) % turn;
  const steps = Math.max(1, Math.ceil(sweep / (2 * Math.acos(1 - ARC_ERROR / radius))));
  const at = (angle: number, distance: number): Point => ({ x: cx + distance * Math.cos(angle), y: cy + distance * Math.sin(angle) });

  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = from + (sweep * step) / steps;

    return [at(angle, radius + width / 2), at(angle, radius - width / 2)];
  });
}
