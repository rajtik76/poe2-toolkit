/** The gem input is spelled out in this package's own types: this keeps them in step with what gem-extractor gives. */

import type { Gem, GemRequirement, GemScaling } from '@poe2-toolkit/gem-extractor';
import { describe, expect, it } from 'vitest';

import type { TooltipGem, TooltipGemRequirement, TooltipGemScaling } from '../src/index.js';

/** Compiles only while gem-extractor's output fits the gem tooltip's input (`npm run typecheck`). */
function fits(gem: Gem, scaling: GemScaling, requirement: GemRequirement): [TooltipGem, TooltipGemScaling, TooltipGemRequirement] {
  return [gem, scaling, requirement];
}

describe("gem-extractor's output", () => {
  it('is what the gem tooltip reads', () => {
    expect(fits).toBeTypeOf('function');
  });
});
