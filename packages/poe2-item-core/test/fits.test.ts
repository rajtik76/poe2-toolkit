/** The extractors' data fits the shapes item-core reads, and what it gives fits tooltip-core's item input. */

import type { Item, QualityType } from '@poe2-toolkit/item-extractor';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import type { ItemTooltipInput } from '@poe2-toolkit/tooltip-core';
import { describe, expectTypeOf, it } from 'vitest';

import type { CoreAugment, CoreBase, CoreQualityType, SocketedAugments } from '../src/index';

describe('the shapes item-core reads', () => {
  it("takes item-extractor's Item as a base and rune-extractor's Rune as an augment", () => {
    expectTypeOf<Item>().toMatchTypeOf<CoreBase>();
    expectTypeOf<Rune>().toMatchTypeOf<CoreAugment>();
    expectTypeOf<QualityType>().toMatchTypeOf<CoreQualityType>();
  });

  it("gives tooltip-core's item input its augments and their slots", () => {
    expectTypeOf<SocketedAugments<Rune>['augments']>().toMatchTypeOf<NonNullable<ItemTooltipInput['augments']>>();
    expectTypeOf<SocketedAugments<Rune>['augmentSlots']>().toMatchTypeOf<NonNullable<ItemTooltipInput['augmentSlots']>>();
  });
});
