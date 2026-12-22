import { buildScene } from '@poe2-toolkit/tree-scene';
import type { PlacedNode, Scene } from '@poe2-toolkit/tree-scene';
import { describe, expect, it } from 'vitest';
import { masteryKey, withLitMasteries } from '../src/tree/litMasteries';

const node = (skill: number, kind: PlacedNode['kind']) => [skill, { skill, kind } as PlacedNode] as const;
const placed = new Map([node(1, 'mastery'), node(2, 'notable'), node(3, 'mastery')]);

describe('masteryKey', () => {
  it('keeps the masteries, sorted, and ignores unknown ids', () => {
    expect(masteryKey(new Set([3, 2, 1, 99]), placed)).toBe('1,3');
    expect(masteryKey(new Set([2]), placed)).toBe('');
    expect(masteryKey(null, placed)).toBe('');
  });
});

describe('withLitMasteries', () => {
  const scene = {
    ...buildScene({ version: 't', constants: { centreInnerRadius: 0 }, groups: {}, nodes: {}, classes: [], jewelSlots: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } }),
    masteryEffects: [
      { skill: 1, x: 0, y: 0, size: 1, patternKey: 'a', active: false },
      { skill: 2, x: 0, y: 0, size: 1, patternKey: 'b', active: false },
    ],
  } satisfies Scene;

  it('returns the scene itself when nothing is to be lit', () => {
    expect(withLitMasteries(scene, '')).toBe(scene);
  });

  it('lights only the keyed patterns, on a copy', () => {
    const drawn = withLitMasteries(scene, '1');

    expect(drawn.masteryEffects.map((effect) => effect.active)).toEqual([true, false]);
    expect(scene.masteryEffects[0]?.active).toBe(false);
  });
});
