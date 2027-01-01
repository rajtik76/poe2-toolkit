import { describe, expect, it } from 'vitest';

import { fixedLevel, gemLimits } from '../src/index';

describe('gemLimits', () => {
  it('takes a skill gem to level 20 and 20% quality, a corrupted one a level and 3% further', () => {
    const skill = { type: 'active', maxLevel: 20, maxQuality: 20 };

    expect(gemLimits(skill)).toEqual({ level: 20, levelFromCorruption: 0, quality: 20 });
    expect(gemLimits(skill, true)).toEqual({ level: 20, levelFromCorruption: 1, quality: 23 });
  });

  it('gives a support one level and no quality, which corruption does not change', () => {
    expect(gemLimits({ type: 'support', maxLevel: 1, maxQuality: 0 }, true)).toEqual({ level: 1, levelFromCorruption: 0, quality: 0 });
  });

  it('leaves a gem of one fixed level at it', () => {
    expect(gemLimits({ type: 'active', minLevel: 20, maxLevel: 20, maxQuality: 20 }, true)).toEqual({ level: 20, levelFromCorruption: 0, quality: 23 });
  });
});

describe('fixedLevel', () => {
  it('is the level of a gem that has one alone above 1', () => {
    expect([fixedLevel({ minLevel: 20, maxLevel: 20 }), fixedLevel({ maxLevel: 20 }), fixedLevel({ maxLevel: 1 }), fixedLevel({})]).toEqual([20, undefined, undefined, undefined]);
  });
});
