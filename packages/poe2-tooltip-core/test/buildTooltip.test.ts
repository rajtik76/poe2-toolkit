import { describe, expect, it } from 'vitest';

import { buildTooltip, NODE_FRAMES } from '../src/index.js';
import { DATA, node } from './fixture.js';

describe('buildTooltip for a passive node', () => {
  it('titles the node, lists its marked-up stats and its flavour, and draws its kind\'s header', () => {
    const tooltip = buildTooltip(
      {
        kind: 'node',
        node: node({
          name: 'Heavy Blow',
          isNotable: true,
          stats: ['20% increased Damage with Hits', 'Two\nlines'],
          statsMarkup: ['20% increased Damage with [Hit|Hits]', 'Two\nlines'],
          flavourText: 'Old words',
          recipe: ['Fear', 'Ire', 'Unknown'],
        }),
      },
      DATA,
    );

    expect(tooltip).toEqual({
      frame: 'notable',
      header: DATA.art.passive.headers.notable,
      title: [{ text: 'Heavy Blow', colour: 'skillpopuptitle' }],
      sections: [
        [
          [
            { text: '20% increased Damage with ', colour: 'magic' },
            { text: 'Hits', colour: 'magic', keyword: 'Hit' },
          ],
          [{ text: 'Two', colour: 'magic' }],
          [{ text: 'lines', colour: 'magic' }],
        ],
        [[{ text: 'Old words', colour: 'unique', italic: true }]],
      ],
      // An item the data does not know is left out.
      anointment: [DATA.anointments['Fear'], DATA.anointments['Ire']],
      align: 'left',
    });
  });

  it('reads the plain stats without marked-up lines and leaves out empty sections', () => {
    const tooltip = buildTooltip({ kind: 'node', node: node({ stats: ['+5 to Strength'] }) }, DATA);

    expect(tooltip.frame).toBe('normal');
    expect(tooltip.sections).toEqual([[[{ text: '+5 to Strength', colour: 'magic' }]]]);
    expect(buildTooltip({ kind: 'node', node: node({ isJewelSocket: true }) }, DATA).sections).toEqual([]);
  });

  it('gives a jewel socket and a keystone their own header and an ascendancy notable the notable one', () => {
    expect(buildTooltip({ kind: 'node', node: node({ isJewelSocket: true }) }, DATA).header).toBe(DATA.art.passive.headers.jewel);
    expect(buildTooltip({ kind: 'node', node: node({ isJewelSocket: true, name: 'Hit Socket', nameMarkup: '[Hit] Socket' }) }, DATA).title).toEqual([
      { text: 'Hit', colour: 'skillpopuptitle', keyword: 'Hit' },
      { text: ' Socket', colour: 'skillpopuptitle' },
    ]);
    expect(buildTooltip({ kind: 'node', node: node({ isKeystone: true }) }, DATA).frame).toBe('keystone');
    expect(buildTooltip({ kind: 'node', node: node({ isNotable: true, ascendancyName: 'Lich' }) }, DATA).frame).toBe('notable');
    expect(NODE_FRAMES.ascendancyNormal).toBe('normal');
  });

  it('builds from a node known outside the tree: its name, stats and kind', () => {
    const reference = { name: 'Heavy Blow', stats: ['20% increased Damage'], isNotable: true, recipe: ['Ire'] };

    expect(buildTooltip({ kind: 'node', node: reference }, DATA)).toMatchObject({
      frame: 'notable',
      title: [{ text: 'Heavy Blow', colour: 'skillpopuptitle' }],
      anointment: [DATA.anointments['Ire']],
    });
  });
});

describe('buildTooltip for a keyword popup', () => {
  it('titles the term and gives its definition in paragraphs, its own links kept', () => {
    expect(buildTooltip({ kind: 'keyword', id: 'Ignite' }, DATA)).toEqual({
      frame: null,
      header: null,
      title: [{ text: 'Ignite', colour: 'skillpopuptitle' }],
      sections: [
        [
          [
            { text: 'Ignite is an Ailment that deals ', colour: '#baad86' },
            { text: 'Fire', colour: '#baad86', keyword: 'Fire' },
            { text: ' damage.', colour: '#baad86' },
          ],
          [],
          [{ text: 'It lasts 4 seconds.', colour: '#baad86' }],
        ],
      ],
      anointment: [],
      align: 'center',
    });
  });

  it('throws for a key the data has no popup for, a name of the object prototype included', () => {
    expect(() => buildTooltip({ kind: 'keyword', id: 'Nope' }, DATA)).toThrow('no keyword popup "Nope"');
    expect(() => buildTooltip({ kind: 'keyword', id: 'constructor' }, DATA)).toThrow('no keyword popup "constructor"');
    expect(buildTooltip({ kind: 'node', node: node({ recipe: ['toString'] }) }, DATA).anointment).toEqual([]);
  });
});
