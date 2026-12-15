/** The augment input is spelled out in this package's own types: this keeps them in step with what rune-extractor gives. */

import type { Rune } from '@poe2-toolkit/rune-extractor';
import { describe, expect, it } from 'vitest';

import type { TooltipAugment } from '../src/index.js';

/** Compiles only while rune-extractor's output fits the augment tooltip's input (`npm run typecheck`). */
function fits(rune: Rune): TooltipAugment {
  return rune;
}

describe("rune-extractor's output", () => {
  it('is what the augment tooltip reads', () => {
    expect(fits).toBeTypeOf('function');
  });
});
