import { describe, expect, it } from 'vitest';

import { SUPPORT_ATTRIBUTE_POINTS, supportBrackets, supportRequirement } from '../src/supportRequirement';
import type { SupportRequirement } from '../src/supportRequirement';

describe('supportRequirement', () => {
  it('takes the fixed points of each attribute a support weighs, whatever the weight', () => {
    expect(SUPPORT_ATTRIBUTE_POINTS).toBe(5);
    expect(supportRequirement({ str: 0, dex: 0, int: 100 }, true)).toEqual({ str: 0, dex: 0, int: 5 });
    // Greatwolf's Bane weighs 50% Strength and shows "+5 Str" on poe2db.
    expect(supportRequirement({ str: 50, dex: 0, int: 0 }, true)).toEqual({ str: 5, dex: 0, int: 0 });
    expect(supportRequirement({ str: 0, dex: 60, int: 40 }, true)).toEqual({ str: 0, dex: 5, int: 5 });
  });

  it('is null for a skill gem and for a support that weighs no attribute', () => {
    expect(supportRequirement({ str: 0, dex: 0, int: 100 }, false)).toBeNull();
    expect(supportRequirement({ str: 0, dex: 0, int: 0 }, true)).toBeNull();
  });
});

describe('supportBrackets', () => {
  const takes = (requirement: SupportRequirement | null) => ({ supportRequirement: requirement });
  const dex = takes({ str: 0, dex: 5, int: 0 });
  const int = takes({ str: 0, dex: 0, int: 5 });

  it('sums the points every socketed support takes, as the game showed it', () => {
    // Two Dex supports socketed: both show 10, a third in the inventory 15.
    expect(supportBrackets(dex, [dex, dex, int], { isSocketed: true })).toEqual({ dex: 10 });
    expect(supportBrackets(dex, [dex, dex, int], { isSocketed: false })).toEqual({ dex: 15 });
    // The third socketed: all show 15.
    expect(supportBrackets(dex, [dex, dex, dex], { isSocketed: true })).toEqual({ dex: 15 });
  });

  it('gives each attribute a support takes, and nothing for a gem that takes none', () => {
    const both = takes({ str: 0, dex: 5, int: 5 });

    expect(supportBrackets(both, [int, takes(null)], { isSocketed: false })).toEqual({ dex: 5, int: 10 });
    expect(supportBrackets(takes(null), [dex], { isSocketed: false })).toBeNull();
  });
});
