import { describe, expect, it } from 'vitest';

import { markupLines, pickNumbers } from '../src/index.js';
import { DATA } from './fixture.js';

describe('markupLines', () => {
  it('reads plain text as one run in the given colour', () => {
    expect(markupLines('20% increased maximum Life', 'magic', DATA)).toEqual([[{ text: '20% increased maximum Life', colour: 'magic' }]]);
  });

  it('links a keyword the data has a popup for, by its key, showing the text after the pipe', () => {
    expect(markupLines('Ignite on [Hit|Hits], [Fire] and [Shock|Shocks]', 'magic', DATA)).toEqual([
      [
        { text: 'Ignite on ', colour: 'magic' },
        { text: 'Hits', colour: 'magic', keyword: 'Hit' },
        { text: ', ', colour: 'magic' },
        { text: 'Fire', colour: 'magic', keyword: 'Fire' },
        // No popup for Shock in the data: plain text, joined with its neighbours.
        { text: ' and Shocks', colour: 'magic' },
      ],
    ]);
  });

  it('colours and styles the text inside a tag, nested tags included', () => {
    expect(markupLines('Grants Skill: <underline>{Into <fire>{the [Fire]}}', 'magic', DATA)).toEqual([
      [
        { text: 'Grants Skill: ', colour: 'magic' },
        { text: 'Into ', colour: 'magic', underline: true },
        { text: 'the ', colour: 'fire', underline: true },
        { text: 'Fire', colour: 'fire', underline: true, keyword: 'Fire' },
      ],
    ]);
  });

  it('knows the italic and bold tags and a spelled-out rgb colour', () => {
    expect(markupLines('<i>{a}<b>{b}<rgb(1,2,3)>{c}', 'magic', DATA)).toEqual([
      [
        { text: 'a', colour: 'magic', italic: true },
        { text: 'b', colour: 'magic', bold: true },
        { text: 'c', colour: 'rgb(1,2,3)' },
      ],
    ]);
  });

  it('leaves a tag it does not know as plain text in the surrounding style', () => {
    expect(markupLines('<smaller>{x} y', 'magic', DATA)).toEqual([[{ text: 'x y', colour: 'magic' }]]);
    // A name of the object prototype is no colour and no popup.
    expect(markupLines('<constructor>{a} [toString]', 'magic', DATA)).toEqual([[{ text: 'a toString', colour: 'magic' }]]);
  });

  it('keeps a bracket or angle bracket that opens no markup', () => {
    expect(markupLines('a < b [c', 'magic', DATA)).toEqual([[{ text: 'a < b [c', colour: 'magic' }]]);
  });

  it('splits lines, a CRLF as one break, and gives an empty line no runs', () => {
    expect(markupLines('one\r\n\r\ntwo', 'valuedefault', DATA, { italic: true })).toEqual([
      [{ text: 'one', colour: 'valuedefault', italic: true }],
      [],
      [{ text: 'two', colour: 'valuedefault', italic: true }],
    ]);
  });

  it('draws an inline image the data knows, a run of its own, and leaves out one it does not', () => {
    expect(markupLines('Growth (<<support_context_spell>>)<<unknown>><<constructor>>', 'magic', DATA)).toEqual([
      [
        { text: 'Growth (', colour: 'magic' },
        { text: '', colour: 'magic', image: 'Art/SupportContextTriggerSpell' },
        { text: ')', colour: 'magic' },
      ],
    ]);
    // Tooltip data from before inline images has none.
    expect(markupLines('a<<support_context_spell>>b', 'magic', { ...DATA, images: undefined } as unknown as typeof DATA)).toEqual([
      [{ text: 'ab', colour: 'magic' }],
    ]);
  });

  it('reads through a font tag and leaves out an inline icon', () => {
    expect(markupLines("<<ExpedRuneFire>><font:'fontin'>{<italic>{<rgb(110,87,66)>{Monsters gain:}}} more", 'magic', DATA)).toEqual([
      [
        { text: 'Monsters gain:', colour: 'rgb(110,87,66)', italic: true },
        { text: ' more', colour: 'magic' },
      ],
    ]);
  });

  it('ignores an rgb tag with no colour to spell out', () => {
    expect(markupLines('<rgb>{x}', 'magic', DATA)).toEqual([[{ text: 'x', colour: 'magic' }]]);
  });

  it('ends an unclosed tag at the end of the line', () => {
    expect(markupLines('<fire>{burn', 'magic', DATA)).toEqual([[{ text: 'burn', colour: 'fire' }]]);
  });
});

describe('pickNumbers', () => {
  it("keeps a line's band, which has no text", () => {
    const line = [{ text: '', colour: 'magic', band: 'green' }, { text: '2 more', colour: 'magic' }];

    expect(pickNumbers(line, { value: 'valuedefault', dash: '#777' })[0]).toBe(line[0]);
  });

  it("keeps a label at a line's edge whole", () => {
    const line = [{ text: 'T2', colour: 'default', edge: 'right' as const }, { text: 'more', colour: 'magic' }];

    expect(pickNumbers(line, { value: 'valuedefault', dash: '#777' })).toEqual(line);
  });

  it("picks out a line's numbers and a range's dash, leaving a linked word and the text around them", () => {
    const [line] = markupLines('+(10-14) to maximum [Hit|Hits], 2 more', 'magic', DATA);

    expect(pickNumbers(line!, { value: 'valuedefault', dash: '#777' })).toEqual([
      // The sign before a range keeps the line's colour, as on a gem's.
      { text: '+', colour: 'magic' },
      { text: '(10', colour: 'valuedefault' },
      { text: '—', colour: '#777' },
      { text: '14)', colour: 'valuedefault' },
      { text: ' to maximum ', colour: 'magic' },
      { text: 'Hits', colour: 'magic', keyword: 'Hit' },
      { text: ', ', colour: 'magic' },
      { text: '2', colour: 'valuedefault' },
      { text: ' more', colour: 'magic' },
    ]);
  });
});
