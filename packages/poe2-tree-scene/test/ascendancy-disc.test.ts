import { describe, expect, it } from 'vitest';
import { ascendancyDiscOwner, ascendancyOffset } from '../src/index.js';
import type { Scene } from '../src/index.js';

describe('ascendancyOffset', () => {
  const scene = {
    centre: {
      centre: { x: 100, y: 200 },
      ascendancies: [{ id: 'Titan', worldAnchor: { x: 5000, y: 7000 } }],
    },
  } as unknown as Scene;

  it('relocates the active disc onto the hub', () => {
    expect(ascendancyOffset(scene, 'Titan')).toEqual({ x: 100 - 5000, y: 200 - 7000 });
  });

  it('returns null with no active disc or an unknown id', () => {
    expect(ascendancyOffset(scene, undefined)).toBeNull();
    expect(ascendancyOffset(scene, 'Nope')).toBeNull();
  });
});

describe('ascendancyDiscOwner', () => {
  const scene = {
    centre: {
      ascendancies: [
        { id: 'Lich' },
        { id: 'Abyssal Lich', replaces: 'Lich' },
      ],
    },
  } as unknown as Scene;

  it('maps a replacing ascendancy onto the nodes it plays on', () => {
    expect(ascendancyDiscOwner(scene, 'Abyssal Lich')).toBe('Lich');
    expect(ascendancyDiscOwner(scene, 'Lich')).toBe('Lich');
  });

  it('keeps an unknown id and returns undefined with no active disc', () => {
    expect(ascendancyDiscOwner(scene, 'Nope')).toBe('Nope');
    expect(ascendancyDiscOwner(scene, undefined)).toBeUndefined();
  });
});
