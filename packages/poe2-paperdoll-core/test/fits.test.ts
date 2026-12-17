/** The extractors' data fits the shapes paperdoll-core reads. */

import type { Item } from '@poe2-toolkit/item-extractor';
import type { Mod } from '@poe2-toolkit/mod-extractor';
import type { PaperdollData } from '@poe2-toolkit/paperdoll-extractor';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import { describe, expectTypeOf, it } from 'vitest';

import type { DollAugment, DollItem, DollLayout, DollMod } from '../src/index';

describe('the shapes paperdoll-core reads', () => {
  it("takes paperdoll-extractor's panel, item-extractor's items, rune-extractor's augments and mod-extractor's mods", () => {
    expectTypeOf<PaperdollData>().toMatchTypeOf<DollLayout>();
    expectTypeOf<Item>().toMatchTypeOf<DollItem>();
    expectTypeOf<Rune>().toMatchTypeOf<DollAugment>();
    expectTypeOf<Mod>().toMatchTypeOf<DollMod>();
  });
});
