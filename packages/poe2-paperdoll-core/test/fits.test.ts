/** The extractors' data fits the shapes paperdoll-core reads. */

import type { Item } from '@poe2-toolkit/item-extractor';
import type { Mod } from '@poe2-toolkit/mod-extractor';
import type { PaperdollData } from '@poe2-toolkit/paperdoll-extractor';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import { describe, expectTypeOf, it } from 'vitest';

import type { DollItem, DollMod, PaperdollCoreData } from '../src/index';

describe('the shapes paperdoll-core reads', () => {
  it("takes paperdoll-extractor's panel, item-extractor's items, mod-extractor's mods and rune-extractor's augments", () => {
    expectTypeOf<PaperdollData>().toMatchTypeOf<PaperdollCoreData['layout']>();
    expectTypeOf<Item>().toMatchTypeOf<DollItem>();
    expectTypeOf<Mod>().toMatchTypeOf<DollMod>();
    expectTypeOf<Record<string, Rune>>().toMatchTypeOf<NonNullable<PaperdollCoreData['augments']>>();
  });
});
