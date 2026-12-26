/** The item input is spelled out in this package's own types: this keeps them in step with what the extractors give. */

import type { CoreBase } from '@poe2-toolkit/item-core';
import type { Item, QualityType } from '@poe2-toolkit/item-extractor';
import type { Mod, ModBundle } from '@poe2-toolkit/mod-extractor';
import { describe, expect, it } from 'vitest';

import type { ItemTooltipInput, TooltipItem, TooltipMod, TooltipQualityType } from '../src/index.js';

/** Compiles only while item-extractor's and mod-extractor's output fits the item tooltip's input (`npm run typecheck`). */
function fits(item: Item, mod: Mod, bundle: ModBundle, quality: QualityType): [TooltipItem, TooltipMod, ItemTooltipInput['descriptions'], TooltipQualityType] {
  return [item, mod, bundle.descriptions, quality];
}

/** Compiles only while item-core's base reads its tags and rarity as the tooltip's item does: an app keeps one base. */
function fitsBoth(base: CoreBase): [TooltipItem['tags'], TooltipItem['rarity'] | undefined] {
  return [base.tags, base.rarity];
}

describe("item-extractor's and mod-extractor's output", () => {
  it('is what the item tooltip reads', () => {
    expect(fits).toBeTypeOf('function');
  });

  it("fits item-core's base at once", () => {
    expect(fitsBoth).toBeTypeOf('function');
  });
});
