import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, NODE_FRAMES } from '../src/index.js';
import type { TooltipData, TooltipNode } from '../src/index.js';
import { DATA, node, nodeInput } from './fixture.js';

describe('buildTooltip for a passive node', () => {
  it('titles the node, lists its marked-up stats and its flavour, and draws its kind\'s header', () => {
    const tooltip = buildTooltip(
      nodeInput({
        name: 'Heavy Blow',
        isNotable: true,
        stats: ['20% increased Damage with Hits', 'Two\nlines'],
        statsMarkup: ['20% increased Damage with [Hit|Hits]', 'Two\nlines'],
        flavourText: 'Old words',
        recipe: ['Fear', 'Ire', 'Unknown'],
      }),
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
      problems: [],
    });
  });

  it('reads the plain stats without marked-up lines and leaves out empty sections', () => {
    const tooltip = buildTooltip(nodeInput({ stats: ['+5 to Strength'] }), DATA);

    expect(tooltip.frame).toBe('normal');
    expect(tooltip.sections).toEqual([[[{ text: '+5 to Strength', colour: 'magic' }]]]);
    expect(buildTooltip(nodeInput({ isJewelSocket: true }), DATA).sections).toEqual([]);
  });

  it('gives a jewel socket and a keystone their own header and an ascendancy notable the notable one', () => {
    expect(buildTooltip(nodeInput({ isJewelSocket: true }), DATA).header).toBe(DATA.art.passive.headers.jewel);
    expect(buildTooltip(nodeInput({ isJewelSocket: true, name: 'Hit Socket', nameMarkup: '[Hit] Socket' }), DATA).title).toEqual([
      { text: 'Hit', colour: 'skillpopuptitle', keyword: 'Hit' },
      { text: ' Socket', colour: 'skillpopuptitle' },
    ]);
    expect(buildTooltip(nodeInput({ isKeystone: true }), DATA).frame).toBe('keystone');
    expect(buildTooltip(nodeInput({ isNotable: true, ascendancyName: 'Lich' }), DATA).frame).toBe('notable');
    expect(NODE_FRAMES.ascendancyNormal).toBe('normal');
  });

  it('builds from a tree of that one passive, with only what a tooltip reads', () => {
    const reference: TooltipNode = { skill: 7, name: 'Heavy Blow', stats: ['20% increased Damage'], isNotable: true, recipe: ['Ire'] };

    expect(buildTooltip({ kind: 'node', id: 7, tree: { nodes: { 7: reference } } }, DATA)).toMatchObject({
      frame: 'notable',
      title: [{ text: 'Heavy Blow', colour: 'skillpopuptitle' }],
      anointment: [DATA.anointments['Ire']],
    });
  });

  it('is what the build shows there: the override of its class, its pick', () => {
    const option = (id: number, name: string) => ({ id, name, stats: [`Of ${name}`], icon: '' });
    const tree = {
      nodes: {
        1: node({ skill: 1, name: 'Base' }),
        2: node({ skill: 2, name: 'Of the class' }),
        3: node({ skill: 3, name: 'Covenant', isMultipleChoiceVariant: true, options: [option(31, 'Blood'), option(32, 'Bone')] }),
        4: node({ skill: 4, name: 'Attribute', isAttribute: true, options: [option(41, 'Strength')], conditionalOptions: [{ ...option(42, 'Damage'), unlockNodes: [9] }] }),
      },
      classes: [{ id: 5, overridePairs: { 1: 2 }, ascendancies: [] }],
    };
    const title = (id: number, allocation?: object) => {
      const tooltip = buildTooltip({ kind: 'node', id, tree, ...(allocation && { allocation: { allocated: [], ...allocation } }) }, DATA);

      expect(tooltip.problems).toEqual([]);

      return tooltip.title[0]!.text;
    };

    expect([title(1), title(1, { classId: 5 })]).toEqual(['Base', 'Of the class']);
    expect([title(3), title(3, { allocated: [3] }), title(3, { allocated: [3], variantChoices: { 3: 32 } })]).toEqual(['Covenant', 'Blood', 'Bone']);
    expect([title(4), title(4, { attributeChoices: { 4: 'str' } }), title(4, { allocated: [4, 9], variantChoices: { 4: 42 } })]).toEqual(['Attribute', 'Strength', 'Damage']);
  });

  it('has the notable a jewel puts in place of one of the tree\'s, by its own id', () => {
    const jewelPassives = { 8: { skill: 8, name: 'Deep Venom', stats: ['More [Hit|Hits]'] } };

    expect(buildTooltip({ kind: 'node', id: 8, tree: { nodes: {}, jewelPassives } }, DATA)).toMatchObject({
      frame: 'notable',
      title: [{ text: 'Deep Venom' }],
      problems: [],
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
    expect(buildTooltip(nodeInput({ recipe: ['toString'] }), DATA).anointment).toEqual([]);
  });
});

describe('buildTooltip for a passive whose line names an item', () => {
  const line = { skill: 8, name: 'Dowsing', stats: ['Greater/Perfect Ice'], statsMarkup: ['[Greater]/[Perfect|Perfect Ice] found'] };
  const data = { ...DATA, keywordItems: { Greater: { item: 'Metadata/Greater', icon: 'Art/G.dds' }, Perfect: { item: 'Metadata/Perfect', icon: 'Art/P.dds' } } };
  const sectionsOf = (node: object, from = data): unknown => buildTooltip({ kind: 'node', id: 8, tree: { nodes: { 8: { ...line, ...node } } } }, from).sections;

  it.each([['the Atlas', { atlasTree: 'Atlas' }], ['the character\'s tree', {}]])('has the item with its icon on each name, underlined, on %s', (_, tree) => {
    expect(sectionsOf(tree)).toEqual([[[
      { text: 'Greater', colour: 'magic', underline: true, item: data.keywordItems.Greater },
      { text: '/', colour: 'magic' },
      { text: 'Perfect Ice', colour: 'magic', underline: true, item: data.keywordItems.Perfect },
      { text: ' found', colour: 'magic' },
    ]]]);
  });

  it('says at its foot that it is not allocated, on the Atlas alone and where the allocation is given', () => {
    const footOf = (node: object, allocation?: BuildAllocation, from: TooltipData = DATA): unknown =>
      buildTooltip({ kind: 'node', id: 8, tree: { nodes: { 8: { ...line, ...node } } }, ...(allocation && { allocation }) }, from).foot;
    const strings = { ...DATA.strings };
    delete strings['PassiveNodeUnallocated'];

    expect(footOf({ atlasTree: 'Atlas' }, { allocated: [] })).toEqual([[{ text: 'Unallocated', colour: 'default' }]]);
    expect([
      footOf({ atlasTree: 'Atlas' }, { allocated: [8] }), footOf({ atlasTree: 'Atlas' }), footOf({}, { allocated: [] }),
      footOf({ atlasTree: 'Atlas' }, { allocated: [] }, { ...DATA, strings }),
    ]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('does not say so of a root, which no allocation lists', () => {
    const footOf = (root: number): unknown =>
      buildTooltip({ kind: 'node', id: 8, tree: { nodes: { 8: { ...line, atlasTree: 'Atlas' } }, atlasTrees: [{ root }] }, allocation: { allocated: [] } }, DATA).foot;

    expect([footOf(8), footOf(1)]).toEqual([undefined, [[{ text: 'Unallocated', colour: 'default' }]]]);
  });

  it('has the words alone in tooltip data from before the icons', () => {
    expect(sectionsOf({}, DATA as typeof data)).toEqual([[[{ text: 'Greater/Perfect Ice found', colour: 'magic' }]]]);
  });
});

describe('buildTooltip for an Atlas passive with a choice', () => {
  const option = (id: number, line: string) => ({ id, name: `Creed: ${line}`, icon: '', stats: [line] });
  const creed = {
    skill: 7, name: "Craftsman's Creed", stats: ['20% increased Quantity'], isKeystone: true, isMultipleChoiceVariant: true,
    options: [option(70, 'Strength'), option(71, 'Dexterity')],
  };
  const atlas = { nodes: { 7: { ...creed, atlasTree: 'Atlas' } } };
  const picks = (allocation?: BuildAllocation): boolean[] =>
    buildTooltip({ kind: 'node', id: 7, tree: atlas, ...(allocation && { allocation }) }, DATA).options!.items.map(({ picked }) => picked);

  it('shows its own lines and all its options, numbered', () => {
    const tooltip = buildTooltip({ kind: 'node', id: 7, tree: atlas }, DATA);

    expect(tooltip).toMatchObject({
      frame: 'keystone',
      title: [{ text: "Craftsman's Creed" }],
      sections: [[[{ text: '20% increased Quantity' }]], [[{ text: 'Selected option can be reallocated at any time', italic: true }]]],
      sectionStyles: [{ align: 'left' }, { align: 'center' }],
    });
    expect(tooltip.options!.items).toEqual([
      { number: 1, picked: false, lines: [[{ text: 'Strength', colour: '#7474ae' }]] },
      { number: 2, picked: false, lines: [[{ text: 'Dexterity', colour: '#7474ae' }]] },
    ]);
  });

  it('lights the option of an allocated one, the first without a pick, and none before', () => {
    expect(picks({ allocated: [7], variantChoices: { 7: 71 } })).toEqual([false, true]);
    expect(picks({ allocated: [7] })).toEqual([true, false]);
    expect(picks({ allocated: [], variantChoices: { 7: 71 } })).toEqual([false, false]);
  });

  it('names an allocated one by its option, its own lines kept', () => {
    const tooltip = buildTooltip({ kind: 'node', id: 7, tree: atlas, allocation: { allocated: [7], variantChoices: { 7: 71 } } }, DATA);

    expect(tooltip).toMatchObject({ title: [{ text: 'Creed: Dexterity' }], sections: [[[{ text: '20% increased Quantity' }]], expect.anything()] });
  });

  it('lists the options without the hint in tooltip data from before it', () => {
    const strings = { ...DATA.strings };
    delete strings['PassiveSkillMultiSelectionReallocatableNodePopupDescription'];
    const tooltip = buildTooltip({ kind: 'node', id: 7, tree: atlas }, { ...DATA, strings });

    expect([tooltip.sections.length, tooltip.options!.items.length]).toEqual([1, 2]);
  });

  it('leaves one of the character tree with its pick alone', () => {
    const tooltip = buildTooltip({ kind: 'node', id: 7, tree: { nodes: { 7: creed } }, allocation: { allocated: [7] } }, DATA);

    expect(tooltip.title).toMatchObject([{ text: 'Creed: Strength' }]);
    expect(tooltip).not.toHaveProperty('options');
  });
});

describe('buildTooltip for a quest reward', () => {
  const draught = { skill: 40, name: 'Venom Draught', stats: [] };
  const stone = { skill: 41, name: 'Venom Draught of Stone', stats: ['25% increased Stun Threshold'] };
  const veil = { skill: 42, name: 'Venom Draught of the Veil', stats: ['30% increased Hits', 'Second line'], statsMarkup: ['30% increased [Hit|Hits]', 'Second line'] };

  const wolf = { skill: 34, name: 'Head of the Winter Wolf', stats: ['+10% to Cold Resistance'] };
  const tree = { nodes: {}, questRewards: [wolf, draught, { ...stone, choiceOf: 40 }, { ...veil, choiceOf: 40 }] };

  it('shows one without a choice as a small passive', () => {
    const tooltip = buildTooltip({ kind: 'questReward', id: 34, tree }, DATA);

    expect(tooltip).toEqual(buildTooltip(nodeInput(wolf), DATA));
    expect(tooltip).not.toHaveProperty('options');
  });

  it('names one with choices by the picked one, over all of them numbered, the others dimmed', () => {
    const tooltip = buildTooltip({ kind: 'questReward', id: 40, tree, allocation: { allocated: [40], variantChoices: { 40: 42 } } }, DATA);

    expect(tooltip).toMatchObject({
      frame: 'normal',
      title: [{ text: 'Venom Draught of the Veil', colour: 'skillpopuptitle' }],
      sections: [[[{ text: 'Select one option to allocate', colour: 'default', italic: true }]]],
      sectionStyles: [{ align: 'center' }],
    });
    expect(tooltip.options).toEqual({
      items: [
        { number: 1, picked: false, lines: [[{ text: '25% increased Stun Threshold', colour: '#7474ae' }]] },
        {
          number: 2,
          picked: true,
          lines: [
            [{ text: '30% increased ', colour: 'magic' }, { text: 'Hits', colour: 'magic', keyword: 'Hit' }],
            [{ text: 'Second line', colour: 'magic' }],
          ],
        },
      ],
    });
  });

  it('names one without a pick by itself, and hands the art of the options on', () => {
    const options = { row: 'row', numberFrame: 'frame', numberFramePicked: 'frame-on', numbers: ['1'], numbersPicked: ['1-on'] };
    const tooltip = buildTooltip({ kind: 'questReward', id: 40, tree }, { ...DATA, art: { ...DATA.art, options } });

    expect(tooltip.title).toEqual([{ text: 'Venom Draught', colour: 'skillpopuptitle' }]);
    expect(tooltip.options!.items.map(({ picked }) => picked)).toEqual([false, false]);
    expect(tooltip.options!.art).toBe(options);
  });
});
