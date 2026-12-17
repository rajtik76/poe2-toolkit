/** The schema's ItemClassFlags enum, by index. */

import { describe, expect, it } from 'vitest';

import { ITEM_CLASS_FLAGS, itemClassFlag } from '../../src/index';

describe('itemClassFlag', () => {
  it('names an index of the enum, and none past it', () => {
    expect([0, 5, 7].map(itemClassFlag)).toEqual(['WEAPON', 'ARMOUR', 'CURRENCY']);
    expect([8, -1, null, undefined].map(itemClassFlag)).toEqual([null, null, null, null]);
    expect(ITEM_CLASS_FLAGS).toHaveLength(8);
  });
});
