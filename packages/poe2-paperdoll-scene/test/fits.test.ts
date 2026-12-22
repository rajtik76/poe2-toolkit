/** The extractors' data fits the shapes paperdoll-scene reads. */

import type { PaperdollData } from '@poe2-toolkit/paperdoll-extractor';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import { describe, expectTypeOf, it } from 'vitest';

import type { DollAugment, DollLayout } from '../src/index';

describe('the shapes paperdoll-scene reads', () => {
  it("takes paperdoll-extractor's panel and rune-extractor's augments", () => {
    expectTypeOf<PaperdollData>().toMatchTypeOf<DollLayout>();
    expectTypeOf<Rune>().toMatchTypeOf<DollAugment>();
  });
});
