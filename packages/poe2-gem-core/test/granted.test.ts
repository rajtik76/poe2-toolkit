/** The level and the sockets of a skill an item or an ascendancy grants. */

import { describe, expect, it } from 'vitest';

import { grantedSkillLevel, grantedSocketCount } from '../src/index';

const DATA = {
  // Level 4 is past the last a gem reaches by itself.
  requirements: { Granted: { levels: { 1: { requiredLevel: 1 }, 2: { requiredLevel: 3 }, 3: { requiredLevel: 6 }, 4: { requiredLevel: 6 } } } },
  grantedSkillSockets: [{ level: 1, count: 2 }, { level: 10, count: 3 }],
};

describe('grantedSkillLevel', () => {
  it('is the highest level the character has the required level of', () => {
    expect([1, 2, 3, 5, 6, 90].map((level) => grantedSkillLevel(DATA, 'Granted', level))).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('is null for a gem the data has no levels of', () => {
    expect([grantedSkillLevel(DATA, 'Other', 90), grantedSkillLevel(DATA, 'constructor', 90)]).toEqual([null, null]);
  });
});

describe('grantedSocketCount', () => {
  it("grows with the skill's level", () => {
    expect([0, 1, 9, 10, 25].map((level) => grantedSocketCount(DATA, level))).toEqual([0, 2, 2, 3, 3]);
  });
});
