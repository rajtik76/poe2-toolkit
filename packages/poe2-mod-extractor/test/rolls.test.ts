/** canRoll and gameTier on small hand-made mods. */

import { describe, expect, it } from 'vitest';

import { canRoll, gameTier } from '../src/rolls';
import type { RollMod } from '../src/rolls';

const mod = (level: number, tier: number | null, over: Partial<RollMod> = {}): RollMod => ({
  domain: 'Item',
  generationType: 'Prefix',
  group: 'IncreasedMana',
  level,
  tier,
  spawnWeights: [{ tag: 'wand', weight: 1000 }, { tag: 'default', weight: 0 }],
  ...over,
});

const WAND = { modDomain: 'Item', tags: ['wand', 'default'] };
const RING = { modDomain: 'Item', tags: ['ring', 'default'] };

const MODS: Record<string, RollMod> = {
  Mana1: mod(1, 1),
  Mana2: mod(10, 2),
  Mana3: mod(20, 3),
  // Rolls on a ring only: not counted on a wand.
  ManaRing: mod(30, 4, { spawnWeights: [{ tag: 'ring', weight: 1000 }, { tag: 'default', weight: 0 }] }),
  // Another domain, another generation type: other ladders.
  ManaFlask: mod(40, 5, { domain: 'Flask' }),
  ManaSuffix: mod(50, 6, { generationType: 'Suffix' }),
  // The same level as Mana3, above it by the id's ladder.
  Mana3b: mod(20, 7),
  NoTier: mod(20, null),
  Ungrouped: mod(1, null, { group: null }),
};

describe('canRoll', () => {
  it("rolls in the item's domain where the first weight whose tag the item has is above 0", () => {
    expect(canRoll(WAND, MODS.Mana1!)).toBe(true);
    expect(canRoll(RING, MODS.Mana1!)).toBe(false);
    expect(canRoll(WAND, MODS.ManaFlask!)).toBe(false);
    expect(canRoll({ modDomain: 'Item', tags: [] }, mod(1, 1, { spawnWeights: [{ tag: 'wand', weight: 5 }] }))).toBe(false);
    expect(canRoll({ modDomain: 'Item', tags: [] }, mod(1, 1, { spawnWeights: [{ tag: 'default', weight: 5 }] }))).toBe(true);
  });
});

describe('gameTier', () => {
  it('counts from the highest level among the mods of its ladder that roll on the item', () => {
    expect(gameTier(WAND, MODS, 'Mana3b')).toBe(1);
    expect(gameTier(WAND, MODS, 'Mana3')).toBe(2);
    // A mod without a ladder tier ties below one of the same level.
    expect(gameTier(WAND, MODS, 'NoTier')).toBe(3);
    expect(gameTier(WAND, MODS, 'Mana1')).toBe(5);
    expect(gameTier(RING, MODS, 'ManaRing')).toBe(1);
  });

  it('has none for a mod it cannot place', () => {
    expect(gameTier(WAND, MODS, 'Ungrouped')).toBeNull();
    expect(gameTier(WAND, MODS, 'ManaRing')).toBeNull();
    expect(gameTier(WAND, MODS, 'Nope')).toBeNull();
    expect(gameTier(WAND, MODS, 'constructor')).toBeNull();
  });

  it('keeps the ladders of each mod data apart', () => {
    const other = { Mana1: mod(1, 1) };

    expect(gameTier(WAND, MODS, 'Mana1')).toBe(5);
    expect(gameTier(WAND, other, 'Mana1')).toBe(1);
  });
});
