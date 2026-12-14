import { describe, expect, it } from 'vitest';

import { markupOf, plainText } from '../src/text';

describe('plainText', () => {
  it("reads a link as its shown text and a support context's image as its word", () => {
    expect(plainText('Accelerated Growth (<<support_context_spell>>)')).toBe('Accelerated Growth (Spell)');
    expect(plainText('Mana Flare(<<support_context_attack>>)')).toBe('Mana Flare(Attack)');
    expect(plainText('[Hit|Hits] twice')).toBe('Hits twice');
    expect(markupOf('Accelerated Growth (<<support_context_spell>>)')).toBe('Accelerated Growth (<<support_context_spell>>)');
    expect(markupOf('Plain')).toBeUndefined();
  });
});
