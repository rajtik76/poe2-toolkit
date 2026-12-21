/** The gem input is spelled out in this package's own types: this keeps them in step with what gem-extractor gives. */

import type { Gem, GemRequirement, GemScaling, SupportPanel } from '@poe2-toolkit/gem-extractor';
import { describe, expect, it } from 'vitest';

import type { TooltipGem, TooltipGemRequirement, TooltipGemScaling, TooltipSkillGem, TooltipSupportPanel } from '../src/index.js';

/** Compiles only while gem-extractor's output fits the gem tooltip's input (`npm run typecheck`). */
function fits(gem: Gem, scaling: GemScaling, requirement: GemRequirement, panel: SupportPanel): [TooltipGem, TooltipGemScaling, TooltipGemRequirement, TooltipSupportPanel] {
  return [gem, scaling, requirement, panel];
}

/** Compiles only while gem-extractor's gems name the skills an item's tooltip shows (`ItemTooltipInput.gems`). */
function names(gems: Record<string, Gem>): Readonly<Record<string, TooltipSkillGem>> {
  return gems;
}

describe("gem-extractor's output", () => {
  it('is what the gem tooltip reads', () => {
    expect(fits).toBeTypeOf('function');
    expect(names).toBeTypeOf('function');
  });
});
