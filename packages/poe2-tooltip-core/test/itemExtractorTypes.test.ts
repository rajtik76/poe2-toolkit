/** The item input is spelled out in this package's own types: this keeps them in step with what the extractors give. */

import type { Item } from '@poe2-toolkit/item-extractor';
import type { Mod, ModBundle } from '@poe2-toolkit/mod-extractor';
import { describe, expect, it } from 'vitest';

import type { ItemTooltipInput, TooltipItem, TooltipMod } from '../src/index.js';

/** Compiles only while item-extractor's and mod-extractor's output fits the item tooltip's input (`npm run typecheck`). */
function fits(item: Item, mod: Mod, bundle: ModBundle): [TooltipItem, TooltipMod, ItemTooltipInput['descriptions']] {
  return [item, mod, bundle.descriptions];
}

describe("item-extractor's and mod-extractor's output", () => {
  it('is what the item tooltip reads', () => {
    expect(fits).toBeTypeOf('function');
  });
});
