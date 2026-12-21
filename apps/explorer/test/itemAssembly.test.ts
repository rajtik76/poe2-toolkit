// @vitest-environment node
/** A bug in putting an item together is no problem of the pick: it is thrown, not shown as one. */

import type * as ItemCore from '@poe2-toolkit/item-core';
import { describe, expect, it, vi } from 'vitest';
import { fittingMods, itemAssembly } from '../src/items/itemBuild';
import { NO_ITEM } from '../src/items/urlState';
import { itemSheetFiles } from './itemFixture';

vi.mock('@poe2-toolkit/item-core', async (original) => ({
  ...(await original<typeof ItemCore>()),
  assembleItem: () => {
    throw new TypeError('a bug');
  },
}));

describe('itemAssembly', () => {
  it("throws what is no problem of the pick's parts", async () => {
    const files = itemSheetFiles();
    const source = {
      patch: '1.0.0.3.3',
      items: files['/d/items/items.json'],
      mods: files['/d/mods/mods.json'],
      descriptions: files['/d/mods/stat-descriptions.json'],
      ladders: {},
      bones: [],
    } as unknown as Parameters<typeof itemAssembly>[0];

    expect(() => itemAssembly(source, { ...NO_ITEM, item: 'Withered Wand' })).toThrow('a bug');
    expect(() => fittingMods(source, { ...NO_ITEM, item: 'Withered Wand', rarity: 'rare', mods: [{ id: 'IncreasedMana1', values: [11] }] })).toThrow('a bug');
  });
});
