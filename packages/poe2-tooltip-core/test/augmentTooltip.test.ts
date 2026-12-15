import { describe, expect, it } from 'vitest';

import { buildTooltip } from '../src/index.js';
import type { TooltipAugment, TooltipData } from '../src/index.js';
import { augment, DATA } from './fixture.js';

const CURRENCY = DATA.frames['Currency']!;

describe('buildTooltip for an augment', () => {
  it('lays out every part the game shows, in its order, with a separator between the groups', () => {
    const tooltip = buildTooltip(
      {
        kind: 'augment',
        name: 'Raven-Touched Shard',
        augment: augment({
          levelRequirement: 60,
          effects: ['Helmets: Raven-Touched', 'Boots: two\nlines'],
          effectsMarkup: ['Helmets: [Rune|Raven-Touched]', 'Boots: two\nlines'],
          type: 'Rune',
          typeMarkup: '[Rune|Rune]',
          limit: { label: '1 Ancient Augment', labelMarkup: '1 [Augment|Ancient Augment]' },
          stackSize: 10,
          description: 'Place into an empty Augment Socket in a Helmet.',
          descriptionMarkup: 'Place into an empty [Augment] Socket in a Helmet.',
          flavourText: 'It reached out\nand touched it.',
          socketBound: true,
        }),
      },
      DATA,
    );

    expect(tooltip).toEqual({
      frame: 'item',
      header: CURRENCY.header,
      title: [{ text: 'Raven-Touched Shard', colour: '#aa9e82' }],
      sections: [
        [
          [{ text: 'Stack Size: ', colour: 'default' }, { text: '1/10', colour: 'valuedefault' }],
          [{ text: 'Rune', colour: 'default', keyword: 'Rune' }],
          [
            { text: 'Limited to: ', colour: 'default' },
            { text: '1 ', colour: 'valuedefault' },
            { text: 'Ancient Augment', colour: 'valuedefault', keyword: 'Augment' },
          ],
        ],
        [[{ text: 'Requires: ', colour: 'default' }, { text: 'Level 60', colour: 'valuedefault' }]],
        [[{ text: 'Socket-bound', colour: 'enchanted', keyword: 'SocketBound' }]],
        [
          [{ text: 'Helmets: ', colour: 'magic' }, { text: 'Raven-Touched', colour: 'magic', keyword: 'Rune' }],
          [{ text: 'Boots: two', colour: 'magic' }],
          [{ text: 'lines', colour: 'magic' }],
        ],
        [
          [{ text: 'It reached out', colour: 'unique', italic: true }],
          [{ text: 'and touched it.', colour: 'unique', italic: true }],
        ],
        [
          [
            { text: 'Place into an empty ', colour: 'default', italic: true },
            { text: 'Augment', colour: 'default', italic: true, keyword: 'Augment' },
            { text: ' Socket in a Helmet.', colour: 'default', italic: true },
          ],
        ],
      ],
      separator: CURRENCY.separator,
      anointment: [],
      align: 'center',
    });
  });

  it("gives a currency augment without a description of its own the game's generic one", () => {
    const tooltip = buildTooltip(
      { kind: 'augment', name: 'Lesser Desert Rune', augment: augment({ effects: ['Armour: +10% to Fire Resistance'], type: 'Rune', stackSize: 10 }) },
      DATA,
    );

    expect(tooltip.sections).toEqual([
      [[{ text: 'Stack Size: ', colour: 'default' }, { text: '1/10', colour: 'valuedefault' }], [{ text: 'Rune', colour: 'default' }]],
      [[{ text: 'Armour: +10% to Fire Resistance', colour: 'magic' }]],
      [
        [
          { text: 'Place into an empty ', colour: 'default', italic: true },
          { text: 'Augment', colour: 'default', italic: true, keyword: 'Augment' },
          { text: ' Socket in a Weapon or Armour.', colour: 'default', italic: true },
        ],
      ],
    ]);
  });

  it('shows neither a stack size nor a description for an augment that is no currency item and has none', () => {
    const tooltip = buildTooltip(
      { kind: 'augment', name: 'Legacy of Kingsguard', augment: augment({ effects: ['Body Armours: Recover'], limit: { label: '1' } }) },
      DATA,
    );

    expect(tooltip.sections).toEqual([
      [[{ text: 'Limited to: ', colour: 'default' }, { text: '1', colour: 'valuedefault' }]],
      [[{ text: 'Body Armours: Recover', colour: 'magic' }]],
    ]);
  });

  it('drops the stack size and the description of an augment in a socket', () => {
    const tooltip = buildTooltip(
      {
        kind: 'augment',
        name: 'Greater Iron Rune',
        augment: augment({ type: 'Rune', stackSize: 10, levelRequirement: 30, effects: ['Armour: 18% increased Armour'], description: 'Place it.' }),
        socketed: true,
      },
      DATA,
    );

    expect(tooltip.sections).toEqual([
      [[{ text: 'Rune', colour: 'default' }]],
      [[{ text: 'Requires: ', colour: 'default' }, { text: 'Level 30', colour: 'valuedefault' }]],
      [[{ text: 'Armour: 18% increased Armour', colour: 'magic' }]],
    ]);
  });

  it('adds the bonded effects under the effects on request, each after the game\'s label, in an item\'s socket too', () => {
    const rune = augment({
      effects: ['Armour: +14% to Fire Resistance'],
      bonded: ['Armour: +20 to maximum Life', 'Wand or Staff: two\nlines'],
      bondedMarkup: ['Armour: +20 to maximum [Life|Life]', 'Wand or Staff: two\nlines'],
    });
    const bondedLines = [
      [{ text: 'Armour: +14% to Fire Resistance', colour: 'magic' }],
      [
        { text: 'Bonded', colour: 'magic', keyword: 'ShamanOnlyMods' },
        { text: ': Armour: +20 to maximum Life', colour: 'magic' },
      ],
      [{ text: 'Bonded', colour: 'magic', keyword: 'ShamanOnlyMods' }, { text: ': Wand or Staff: two', colour: 'magic' }],
      [{ text: 'lines', colour: 'magic' }],
    ];

    expect(buildTooltip({ kind: 'augment', name: 'Desert Rune', augment: rune }, DATA).sections[0]).toEqual([bondedLines[0]]);
    expect(buildTooltip({ kind: 'augment', name: 'Desert Rune', augment: rune, bonded: true }, DATA).sections[0]).toEqual(bondedLines);

    // Without the lines as the game writes them, the plain ones: here the same text, its link gone.
    const plain = { ...rune };
    delete plain.bondedMarkup;

    expect(buildTooltip({ kind: 'augment', name: 'Desert Rune', augment: plain, bonded: true, socketed: true }, DATA).sections).toEqual([bondedLines]);
  });

  it('shows in a socket only the lines for the slots of its item, keeping a line with no slot', () => {
    const rune = augment({
      effects: ['Martial Weapon: 18% increased Physical Damage', 'Armour: 18% increased Armour', 'No slot here'],
      effectsMarkup: ['[MartialWeapon|Martial Weapon]: 18% increased Physical Damage', 'Armour: 18% increased Armour', 'No slot here'],
      bonded: ['Martial Weapon: +1% Critical Hit Chance', 'Boots: +20 to maximum Life'],
    });
    const lines = (socketed: { slots: string[] }) =>
      buildTooltip({ kind: 'augment', name: 'Greater Iron Rune', augment: rune, socketed, bonded: true }, DATA).sections[0]!.map((line) =>
        line.map((span) => span.text).join(''));

    expect(lines({ slots: ['Armour', 'Boots'] })).toEqual(['Armour: 18% increased Armour', 'No slot here', 'Bonded: Boots: +20 to maximum Life']);
    expect(lines({ slots: ['Martial Weapon'] })).toEqual([
      'Martial Weapon: 18% increased Physical Damage',
      'No slot here',
      'Bonded: Martial Weapon: +1% Critical Hit Chance',
    ]);
  });

  it('says an entry of an older rune-extractor is one, instead of failing on a missing field', () => {
    const old = { levelRequirement: 15, effects: ['Armour: +14% to Fire Resistance'] } as unknown as TooltipAugment;

    expect(() => buildTooltip({ kind: 'augment', name: 'Desert Rune', augment: old }, DATA)).toThrow(
      'augment "Desert Rune" is from before rune-extractor 1.3.0: it has no bonded, type, limit, stackSize, description, flavourText, socketBound',
    );
  });

  it('throws without the currency frame: tooltip data from before augments', () => {
    const old: Partial<TooltipData> = { ...DATA };
    delete old.frames;
    const input = { kind: 'augment', name: 'Rune', augment: augment() } as const;

    expect(() => buildTooltip(input, old as TooltipData)).toThrow('no item frame "Currency"');
    expect(() => buildTooltip(input, { ...DATA, frames: {} })).toThrow('no item frame "Currency"');
  });
});
