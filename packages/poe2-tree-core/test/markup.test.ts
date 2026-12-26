import { describe, expect, it } from 'vitest';

import { markedName, markedStats, plainText } from '../src/index.js';

describe('plainText', () => {
  it('keeps the shown side of a link and the text of a tag', () => {
    expect(plainText('[SinisterJewelSockets|Sinister] [Jewel] Socket')).toBe('Sinister Jewel Socket');
    expect(plainText('Ritual of the <i>{barya}')).toBe('Ritual of the barya');
  });
});

describe('markedName and markedStats', () => {
  it('read the markup from the text itself, as GGG\'s export writes it', () => {
    expect(markedName('[Jewel] Socket')).toEqual({ name: 'Jewel Socket', nameMarkup: '[Jewel] Socket' });
    expect(markedStats(['20% increased [Spell] Damage', 'plain'])).toEqual({
      stats: ['20% increased Spell Damage', 'plain'],
      statsMarkup: ['20% increased [Spell] Damage', 'plain'],
    });
  });

  it('read the markup given apart, as tree-extractor writes it', () => {
    expect(markedName('Jewel Socket', '[Jewel] Socket')).toEqual({ name: 'Jewel Socket', nameMarkup: '[Jewel] Socket' });
    expect(markedStats(['Spell Damage'], ['[Spell] Damage'])).toEqual({ stats: ['Spell Damage'], statsMarkup: ['[Spell] Damage'] });
  });

  it('trim a name the data ends in a space', () => {
    expect(markedName('Shuriken ')).toEqual({ name: 'Shuriken' });
    expect(markedName('x', '[Attack|Attacks] ')).toEqual({ name: 'Attacks', nameMarkup: '[Attack|Attacks]' });
  });

  it('give no marked-up form for text without markup', () => {
    expect(markedName('Constitution')).toEqual({ name: 'Constitution' });
    expect(markedStats(undefined)).toEqual({ stats: [] });
  });
});
