import { describe, expect, it } from 'vitest';

import { buildTooltip, clientString, TOOLTIP_COLOURS } from '../src/index.js';
import type { Line, Tooltip, TooltipData, TooltipInput, TooltipTab } from '../src/index.js';
import { DATA, gem, granted, level, range, scaling } from './fixture.js';

/** A line as text, each value in braces and each link in brackets, so a test reads the way the tooltip looks. */
function text(line: Line): string {
  return line
    .map((span) => (span.keyword ? `[${span.text}]` : span.colour === TOOLTIP_COLOURS.gemValue ? `{${span.text}}` : span.text))
    .join('');
}

function sections(tooltip: Pick<Tooltip, 'sections'>): string[][] {
  return tooltip.sections.map((section) => section.map(text));
}

interface TabText {
  label: string;
  sections: string[][];
  tabs?: TabText[];
}

function tabText(tab: TooltipTab): TabText {
  return { label: text(tab.label), sections: sections(tab), ...(tab.tabs && { tabs: tab.tabs.map(tabText) }) };
}

function gemTip(input: Omit<Extract<TooltipInput, { kind: 'gem' }>, 'kind'>, data: TooltipData = DATA): Tooltip {
  return buildTooltip({ kind: 'gem', ...input }, data);
}

const ARC = gem({
  name: 'Arc',
  tags: ['Spell', 'Lightning', 'Chaining'],
  tagsMarkup: ['[Spell]', 'Lightning', 'Chaining'],
  description: 'Hits enemies.',
  descriptionMarkup: '[Hit|Hits] enemies.',
  hoverImage: 'Art/GemHoverImageArc',
  tier: 5,
  flavourText: 'Old\nwords',
});

const ARC_SCALING = scaling({
  levels: [
    level(1, {
      costs: [{ text: '8 Mana' }],
      castTime: 1.1,
      spellCritChance: 9,
      stats: [{ text: 'Deals 1 to 20 Lightning Damage' }, { text: 'Chains 5 times', markup: '[Hit|Chains] 5 times' }],
      qualityRange: ['Chains +(0-2) times'],
    }),
    level(5, {
      costs: [{ text: '14 Mana' }],
      castTime: 1.1,
      spellCritChance: 9,
      stats: [{ text: 'Deals 3 to 59 Lightning Damage' }],
      qualityRange: ['Chains +(0-2) times'],
      qualityRangeMarkup: ['[Hit|Chains] +(0-2) times'],
    }),
  ],
  range: range({
    stats: ['Deals (1-31) to (20-585) Lightning Damage', 'Two\nlines'],
    costs: [{ text: '(8-81) Mana' }],
    spellCritChance: { from: 9, to: 9 },
  }),
  qualityRange: ['Chains +(0-2) times'],
});

const ARC_REQUIREMENT = {
  levels: { 1: { requiredLevel: 1, str: 0, dex: 0, int: 0 }, 5: { requiredLevel: 14, str: 0, dex: 0, int: 28 }, 20: { requiredLevel: 90, str: 0, dex: 0, int: 157 } },
};

describe('buildTooltip for a gem', () => {
  it("shows the gem over its level range: the game's labels, its description, stat lines and quality", () => {
    const tooltip = gemTip({ gem: ARC, scaling: ARC_SCALING, requirement: ARC_REQUIREMENT });

    expect(tooltip).toMatchObject({
      frame: 'gem',
      header: null,
      banner: 'gem-title',
      background: 'Art/GemHoverImageArc',
      separator: 'gem-sep',
      anointment: [],
      align: 'left',
    });
    expect(text(tooltip.title)).toBe('Arc');
    expect(tooltip.subtitle).toEqual([{ text: 'Spell', colour: TOOLTIP_COLOURS.gemLabel, keyword: 'Spell' }]);
    expect(sections(tooltip)).toEqual([
      [
        'Lightning, Chaining',
        'Level: {(1}\u2014{20)}',
        'Cost: {(8}\u2014{81)}{ Mana}',
        'Cast Time: {1.10}{s}',
        '[Critical Hit] Chance: {9.00}{%}',
        'Requires: {Level }{(1}\u2014{90)}{, }{(0}\u2014{157)}{ Int}',
      ],
      ['[Hits] enemies.'],
      ['Deals {(1}\u2014{31)} to {(20}\u2014{585)} Lightning Damage', 'Two\nlines'],
      ['{Additional Effects From Quality:}'],
      ['Chains +{(0}\u2014{2)} times'],
      ['Old', 'words'],
      ['Skills can be managed in the Skills Panel.'],
    ]);
    expect(tooltip.sectionStyles).toEqual([
      { align: 'left' },
      { align: 'center' },
      { align: 'center', band: 'gem-band', before: 'gap' },
      { align: 'center', before: 'gap' },
      { align: 'center', band: 'gem-band', before: 'none' },
      { align: 'center' },
      { align: 'center', before: 'gap' },
    ]);
    expect(tooltip.sections[6]).toEqual([[{ text: 'Skills can be managed in the Skills Panel.', colour: TOOLTIP_COLOURS.gemMuted, italic: true }]]);
  });

  it('colours each part: a label, its value, a range\'s dash, a stat line, the description and the flavour', () => {
    const tooltip = gemTip({ gem: ARC, scaling: ARC_SCALING, requirement: ARC_REQUIREMENT });

    expect(tooltip.sections[0]![1]).toEqual([
      { text: 'Level: ', colour: TOOLTIP_COLOURS.gemLabel },
      { text: '(1', colour: TOOLTIP_COLOURS.gemValue },
      { text: '\u2014', colour: TOOLTIP_COLOURS.gemMuted },
      { text: '20)', colour: TOOLTIP_COLOURS.gemValue },
    ]);
    expect(tooltip.sections[0]![0]).toEqual([{ text: 'Lightning, Chaining', colour: TOOLTIP_COLOURS.gemTags }]);
    expect(tooltip.sections[0]![5]![0]).toEqual({ text: 'Requires: ', colour: TOOLTIP_COLOURS.gemTags });
    expect(tooltip.sections[1]).toEqual([[{ text: 'Hits', colour: TOOLTIP_COLOURS.gemDescription, italic: true, keyword: 'Hit' }, { text: ' enemies.', colour: TOOLTIP_COLOURS.gemDescription, italic: true }]]);
    expect(tooltip.sections[2]![1]).toEqual([
      { text: 'Two', colour: 'magic' },
      { text: '\n', colour: 'magic' },
      { text: 'lines', colour: 'magic' },
    ]);
    expect(tooltip.sections[5]![0]).toEqual([{ text: 'Old', colour: 'unique', italic: true }]);
  });

  it('has no level row for a gem of one fixed level, and requires what that level does without being given it', () => {
    const requirement = { levels: { 20: { requiredLevel: 60, str: 0, dex: 0, int: 0 } } };
    const rows = (own: object, given: object) => sections(gemTip({ gem: gem({ maxLevel: 20, ...own }), scaling: scaling({ levels: [level(20)] }), requirement, ...given })).flat().filter((line) => /^(Level|Requires)/.test(line));

    expect(rows({ minLevel: 20 }, { level: 20 })).toEqual(['Requires: {Level }{60}']);
    expect(rows({ minLevel: 20 }, {})).toEqual(['Requires: {Level }{60}']);
    expect(rows({}, { level: 20 })).toHaveLength(2);
    expect(rows({}, {})).toEqual([]);
  });

  it('shows the gem at a level: its own rows, lines and quality, and the highest level below one it lacks', () => {
    const at5 = gemTip({ gem: ARC, scaling: ARC_SCALING, requirement: ARC_REQUIREMENT, level: 5 });

    expect(sections(at5).slice(0, 3)).toEqual([
      ['Lightning, Chaining', 'Level: {5}', 'Cost: {14}{ Mana}', 'Cast Time: {1.10}{s}', '[Critical Hit] Chance: {9.00}{%}', 'Requires: {Level }{14}{, }{28}{ Int}'],
      ['[Hits] enemies.'],
      ['Deals {3} to {59} Lightning Damage'],
    ]);
    expect(sections(at5)[4]).toEqual(['[Chains] +{(0}\u2014{2)} times']);
    expect(sections(gemTip({ gem: ARC, scaling: ARC_SCALING, level: 3 }))[2]).toEqual(['Deals {1} to {20} Lightning Damage', '[Chains] {5} times']);
    expect(sections(gemTip({ gem: ARC, scaling: ARC_SCALING, level: 0 }))[0]).toContain('Level: {1}');
  });

  describe('at a quality, corrupted', () => {
    /** "{0}" with `added` per mille for each percent, a stat the skill has `own` of from each level on. */
    const bonus = (set: number, stat: string, line: string, permille: number, own?: { level: number; values: number[] }[]) => ({
      set,
      stats: [{ id: stat, permille }],
      ...(own && { own }),
      descriptions: { blocks: [{ stats: [stat], lines: [`gem_quality # "+{0} ${line}"`, `1|# "{0} ${line}"`], order: 0 }], stats: { [stat]: 0 } },
    });
    const STORM = scaling({
      label: 'Storm',
      levels: [4, 5].map((at) => level(at, {
        costs: [{ text: `${at} Mana` }],
        stats: [{ text: 'First' }, { text: `${at} Chains` }, { text: 'Last' }],
        qualityRange: ['+(0-2) Chains', '+(0-4) Bolts'],
      })),
      range: range({ from: 4, to: 5, stats: ['First', '(4-5) Chains', 'Last'] }),
      qualityRange: ['+(0-2) Chains', '+(0-4) Bolts'],
      qualityBonuses: [bonus(0, 'chains', 'Chains', 100, [{ level: 4, values: [4] }, { level: 5, values: [5] }]), bonus(0, 'bolts', 'Bolts', 200)],
    });
    const storm = (extra: object) => sections(gemTip({ gem: gem({ maxLevel: 5 }), scaling: STORM, ...extra }));

    it("adds the bonus into the skill's own line, after the others where it has none, under the quality's row", () => {
      expect(storm({ level: 5, quality: 20 })).toEqual([
        ['Level: {5}', 'Quality: +20%', 'Cost: {5}{ Mana}'],
        ['First', '{7} Chains', 'Last', '{4} Bolts'],
        ['Skills can be managed in the Skills Panel.'],
      ]);
      expect(gemTip({ gem: gem(), scaling: STORM, level: 5, quality: 20 }).sections[0]![1]!.at(-1)).toEqual({ text: '+20%', colour: TOOLTIP_COLOURS.gemStats });
    });

    it('shows no row and no bonus at 0 quality, but in the advanced view, the bonus on its own with its range', () => {
      expect(storm({ level: 5, quality: 0 })).toEqual([['Level: {5}', 'Cost: {5}{ Mana}'], ['First', '{5} Chains', 'Last'], ['Skills can be managed in the Skills Panel.']]);
      expect(storm({ level: 5, quality: 0, advanced: true }).slice(1, 4)).toEqual([
        ['First', '{5} Chains', 'Last'],
        ['{Additional Effects From Quality:}'],
        ['{+0}{(0}\u2014{2)} Chains', '{+0}{(0}\u2014{4)} Bolts'],
      ]);
      expect(storm({ level: 5, quality: 23, advanced: true })[3]).toEqual(['{+2}{(0}\u2014{2)} Chains', '{+4}{(0}\u2014{4)} Bolts']);
    });

    it('shows the bonus on its own over the level range, whose lines are ranges', () => {
      expect(storm({ quality: 20 }).slice(1, 4)).toEqual([['First', '{(4}\u2014{5)} Chains', 'Last'], ['{Additional Effects From Quality:}'], ['{+2}{(0}\u2014{2)} Chains', '{+4}{(0}\u2014{4)} Bolts']]);
      // A skill of one level.
      expect(sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1)], qualityBonuses: [bonus(0, 'bolts', 'Bolts', 200)] }), quality: 20 }))[2]).toEqual(['{+4}{(0}\u2014{4)} Bolts']);
    });

    it("works at the level corruption changed, and requires what the gem's own does", () => {
      const requirement = { levels: { 4: { requiredLevel: 10, str: 0, dex: 0, int: 0 }, 5: { requiredLevel: 14, str: 0, dex: 0, int: 0 } } };

      expect(storm({ level: 5, levelFromCorruption: -1, corrupted: true, requirement, quality: 20 })).toEqual([
        ['Level: 4', '{5 Levels from Gem (Max)}', '-1 Level from Corruption', 'Quality: +20%', 'Cost: {4}{ Mana}', 'Requires: {Level }{14}'],
        ['First', '{6} Chains', 'Last', '{4} Bolts'],
        ['Corrupted'],
        ['Skills can be managed in the Skills Panel.'],
      ]);
      expect(storm({ level: 5, corrupted: true, twiceCorrupted: true, quality: 20 })).toContainEqual(['Twice Corrupted']);
      expect(storm({ level: 4, levelFromCorruption: 1 })[0]).toEqual(['Level: 5', '{4 Levels from Gem}', '+1 Level from Corruption', 'Cost: {5}{ Mana}']);

      // A level the skill has no data of.
      expect(() => storm({ level: 5, levelFromCorruption: 1 })).toThrow('has no level 6, which its level 5 is changed to');
      expect(() => storm({ level: 4, levelFromCorruption: -1 })).toThrow('has no level 3');

      const rows = (own: number, maxLevel: number, levelFromCorruption: number) => sections(gemTip({ gem: gem({ maxLevel }), level: own, levelFromCorruption }))[0]!.slice(1);

      expect(rows(1, 20, 2)).toEqual(['{1 Level from Gem}', '+2 Levels from Corruption']);
      expect(rows(1, 1, -2)).toEqual(['{1 Level from Gem (Max)}', '-2 Levels from Corruption']);
      // The changed level in the colour of a changed value.
      expect(gemTip({ gem: gem(), level: 5, levelFromCorruption: 1 }).sections[0]![0]).toEqual([{ text: 'Level: ', colour: TOOLTIP_COLOURS.gemLabel }, { text: '6', colour: TOOLTIP_COLOURS.gemStats }]);
    });

    it("works at the level the character's modifiers change too, with a row of its own before corruption's", () => {
      const requirement = { levels: { 4: { requiredLevel: 10, str: 0, dex: 0, int: 0 }, 5: { requiredLevel: 14, str: 0, dex: 0, int: 0 } } };

      expect(storm({ level: 4, levelFromGlobalModifiers: 1, requirement })[0]).toEqual([
        'Level: 5', '{4 Levels from Gem}', '+1 Level from Global Modifiers', 'Cost: {5}{ Mana}', 'Requires: {Level }{10}',
      ]);
      expect(storm({ level: 5, levelFromGlobalModifiers: 3, levelFromCorruption: -4 }).at(0)).toEqual([
        'Level: 4', '{5 Levels from Gem (Max)}', '+3 Levels from Global Modifiers', '-4 Levels from Corruption', 'Cost: {4}{ Mana}',
      ]);
      // Two that cancel out: the number is of a value nothing changed.
      expect(storm({ level: 5, levelFromGlobalModifiers: 1, levelFromCorruption: -1, requirement })[0]).toEqual([
        'Level: {5}', '{5 Levels from Gem (Max)}', '+1 Level from Global Modifiers', '-1 Level from Corruption', 'Cost: {5}{ Mana}', 'Requires: {Level }{14}',
      ]);
      expect(() => storm({ level: 5, levelFromGlobalModifiers: 3 })).toThrow('has no level 8, which its level 5 is changed to');

      const rows = (levelFromGlobalModifiers: number) => sections(gemTip({ gem: gem(), level: 5, levelFromGlobalModifiers }))[0]!.at(-1);

      expect([rows(-1), rows(-2)]).toEqual(['-1 Level from Global Modifiers', '-2 Levels from Global Modifiers']);
      // Over the level range there is no level to change.
      expect(storm({ levelFromGlobalModifiers: 3 })[0]![0]).toBe('Level: {(4}\u2014{5)}');
    });

    it("adds a bonus to the set it is of, and to a further skill's lines", () => {
      const sets = scaling({
        levels: [level(1, { stats: [{ text: 'One' }], additionalStatSets: [{ label: 'Second', stats: [{ text: 'Two' }], attackDamage: null }] })],
        qualityBonuses: [bonus(1, 'bolts', 'Bolts', 200)],
        grantedSkills: [granted({ name: 'More', levels: [level(1, { stats: [{ text: 'Three' }] })], qualityBonuses: [bonus(0, 'chains', 'Chains', 100)] })],
        displayOrder: [0, 1],
      });

      expect(gemTip({ gem: gem({ name: 'Own' }), scaling: sets, level: 1, quality: 20 }).tabs?.map(tabText)).toEqual([
        { label: 'Own', sections: [], tabs: [{ label: 'Own', sections: [['One']] }, { label: 'Second', sections: [['Two', '{4} Bolts']] }] },
        { label: 'More', sections: [['Three', '{2} Chains']] },
      ]);

      // On its own it is under the tab of the set too, and after the tabs nothing.
      const alone = gemTip({ gem: gem({ name: 'Own' }), scaling: sets, level: 1, quality: 20, advanced: true });

      expect(alone.tabs?.map(tabText)).toEqual([
        { label: 'Own', sections: [], tabs: [{ label: 'Own', sections: [['One']] }, { label: 'Second', sections: [['Two'], ['{Additional Effects From Quality:}'], ['{+4}{(0}\u2014{4)} Bolts']] }] },
        { label: 'More', sections: [['Three'], ['{Additional Effects From Quality:}'], ['{+2}{(0}\u2014{2)} Chains']] },
      ]);
      expect(sections(alone).at(-1)).toEqual(['Skills can be managed in the Skills Panel.']);
      expect(sections(alone).flat()).not.toContain('{Additional Effects From Quality:}');
    });

    it('puts one line in place of the two it takes over, and after them all where the set does not show its own', () => {
      const both = {
        set: 0,
        stats: [{ id: 'chains', permille: 100 }, { id: 'forks', permille: 100 }],
        own: [{ level: 1, values: [1, 1] }],
        descriptions: {
          blocks: [{ stats: ['chains'], lines: ['1 "One Chain"', '2|# "{0} Chains"'], order: 0 }, { stats: ['forks'], lines: ['1 "One Fork"', '3 ""'], order: 1 }],
          stats: { chains: 0, forks: 1 },
        },
      };
      const at = (lines: string[]) => sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { stats: lines.map((text) => ({ text })) })], qualityBonuses: [both] }), level: 1, quality: 20 }))[1];

      expect(at(['One Chain', 'Between', 'One Fork'])).toEqual(['{3} Chains', 'Between']);
      expect(at(['Between'])).toEqual(['Between', '{3} Chains']);
    });

    it('throws for gem data from before the bonus was given as data, and shows a gem without a bonus as it is', () => {
      expect(() => gemTip({ gem: ARC, scaling: ARC_SCALING, level: 5, quality: 20 })).toThrow('the gem data has no qualityBonuses');
      expect(sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { stats: [{ text: 'Line' }] })] }), level: 1, quality: 20 }))).toEqual([
        ['Level: {1}', 'Quality: +20%'],
        ['Line'],
        ['Skills can be managed in the Skills Panel.'],
      ]);
    });
  });

  it('shows a skill with one level and no range at that level, with no level row', () => {
    const tooltip = gemTip({ gem: gem({ name: 'One', description: 'Plain.' }), scaling: scaling({ levels: [level(1, { castTime: 0.5 })], qualityRange: ['+(0-10)% more'] }) });

    expect(sections(tooltip)).toEqual([['Cast Time: {0.50}{s}'], ['Plain.'], ['{Additional Effects From Quality:}'], ['+{(0}\u2014{10)}% more'], ['Skills can be managed in the Skills Panel.']]);
  });

  it('shows a gem with no scaling by its own fields alone, and a level asked for', () => {
    expect(sections(gemTip({ gem: gem({ tags: ['Spell'] }) }))).toEqual([['Skills can be managed in the Skills Panel.']]);
    expect(sections(gemTip({ gem: gem(), level: 3 }))).toEqual([['Level: {3}'], ['Skills can be managed in the Skills Panel.']]);
    expect(gemTip({ gem: gem() }).subtitle).toBeUndefined();
    expect(gemTip({ gem: ARC, scaling: scaling({ levels: [] }), level: 2 }).sections).toEqual([
      [[{ text: 'Lightning, Chaining', colour: TOOLTIP_COLOURS.gemTags }]],
      expect.anything(),
      expect.anything(),
      expect.anything(),
    ]);
  });

  it("draws a lineage gem's title bar, and the common art behind a gem with no hover image", () => {
    const tooltip = gemTip({ gem: gem({ lineage: true }) });

    expect(tooltip.banner).toBe('gem-title-lineage');
    expect(tooltip.background).toBe('gem-bg');
  });

  it('draws the skill icon in its frame by the title, the item art for a gem without one, and none without either', () => {
    expect(gemTip({ gem: gem({ icon: 'Art/Icon.dds', itemArt: 'Art/Item.dds' }) }).icon).toEqual({ image: 'Art/Icon.dds', frame: 'gem-frame' });
    expect(gemTip({ gem: gem({ itemArt: 'Art/Item.dds' }) }).icon).toEqual({ image: 'Art/Item.dds', frame: 'gem-frame' });
    expect(gemTip({ gem: gem() }).icon).toBeUndefined();
  });

  it("ends with the game's line on how the gem is used: a support's, a meta gem's or a skill's", () => {
    const last = (tooltip: Tooltip) => sections(tooltip).at(-1);

    expect(last(gemTip({ gem: gem({ kind: 'support' }) }))).toEqual(["Place into a Skill's Support Gem socket."]);
    expect(last(gemTip({ gem: gem({ kind: 'spirit', tags: ['Meta'] }) }))).toEqual(["Place Skill Gems into this Meta Gem's sockets."]);
  });

  it("shows a support's families, multipliers and additional reservation", () => {
    const support = gem({ kind: 'support', tags: ['Support'], families: [{ name: 'Seal' }, { name: 'Area' }] });
    const rows = (extra: Parameters<typeof level>[1]): string[] =>
      sections(gemTip({ gem: support, scaling: scaling({ levels: [level(1, extra)] }) }))[0]!;

    expect(rows({ costMultiplier: 120, reservationMultiplier: 120 })).toEqual(['[Category]: {Seal, Area}', 'Cost & Reservation Multiplier: {120}{%}']);
    expect(rows({ costMultiplier: 120, reservationMultiplier: 110 })).toEqual(['[Category]: {Seal, Area}', 'Reservation Multiplier: {110}{%}']);
    expect(rows({ costMultiplier: 120 })).toEqual(['[Category]: {Seal, Area}', 'Cost Multiplier: {120}{%}']);
    expect(rows({ reservation: 15 })).toEqual(['[Category]: {Seal, Area}', 'Additional Reservation: {15}{ }[Spirit]']);
  });

  it("shows a support's requirement after its level requirement, with the brackets the consumer gives", () => {
    const iceBite = gem({ kind: 'support', families: [{ name: 'Ice Bite' }], supportRequirement: { str: 0, dex: 0, int: 5 } });
    const lineage = gem({ kind: 'support', families: [{ name: 'Seal' }], supportRequirement: { str: 0, dex: 0, int: 5 } });
    const tooltip = gemTip({ gem: lineage, requirement: { levels: { 1: { requiredLevel: 65, str: 0, dex: 0, int: 0 } } }, supportBrackets: { int: 10 } });

    expect(sections(tooltip)[0]).toEqual(['[Category]: {Seal}', 'Requires: {Level }{65}', '[Support Requirements]: {+5}{ Int (}{10}{)}']);
    expect(tooltip.sections[0]![2]![0]).toMatchObject({ text: 'Support Requirements', keyword: 'SupportGemRequirements', colour: TOOLTIP_COLOURS.gemTags });
    // Without brackets, and with two attributes, the brackets of the one given.
    expect(sections(gemTip({ gem: iceBite }))[0]).toEqual(['[Category]: {Ice Bite}', '[Support Requirements]: {+5}{ Int}']);
    expect(sections(gemTip({ gem: iceBite, supportBrackets: null }))[0]).toEqual(sections(gemTip({ gem: iceBite }))[0]);
    expect(sections(gemTip({ gem: gem({ supportRequirement: { str: 0, dex: 5, int: 5 } }), supportBrackets: { dex: 15 } }))[0]).toEqual([
      '[Support Requirements]: {+5}{ Dex (}{15}{), }{+5}{ Int}',
    ]);
  });

  it('shows the level a support requires above level 1 only, from its requirement', () => {
    const requires = (requiredLevel?: number): string[] => {
      const requirement = requiredLevel === undefined ? {} : { requirement: { levels: { 1: { requiredLevel, str: 0, dex: 0, int: 0 } } } };

      return sections(gemTip({ gem: gem({ kind: 'support', req: { level: 5 } }), level: 1, ...requirement }))[0]!.filter((line) => line.startsWith('Requires'));
    };

    expect(requires(65)).toEqual(['Requires: {Level }{65}']);
    expect(requires(1)).toEqual([]);
    expect(requires()).toEqual([]);
  });

  it('shows no support requirement for a gem without one, or with tooltip data from before its label', () => {
    const strings = Object.fromEntries(Object.entries(DATA.strings).filter(([id]) => id !== 'SupportGemRequirementsLabel'));
    const iceBite = gem({ kind: 'support', supportRequirement: { str: 0, dex: 0, int: 5 } });

    expect(gemTip({ gem: gem({ kind: 'support', supportRequirement: null }) }).sections).toEqual(gemTip({ gem: gem({ kind: 'support' }) }).sections);
    expect(sections(gemTip({ gem: iceBite }, { ...DATA, strings }))[0]).not.toContainEqual(expect.stringMatching(/Support Requirements/));
  });

  it("shows an attack's speed, time and damage, its cooldown with the uses it stores, and an attack's crit chance", () => {
    const attack = gem({ tags: ['Attack'], weaponRequirement: { text: 'One Hand Mace', textMarkup: '[Mace|One Hand Mace]' } });
    const tooltip = gemTip({
      gem: attack,
      scaling: scaling({
        levels: [level(1, { castTime: 1 })],
        range: range({
          cooldown: { from: 5, to: 4.5 },
          storedUses: { from: 2, to: 3 },
          attackSpeed: { from: 80, to: 80 },
          attackTime: { from: 0.6, to: 0.6 },
          addedAttackTime: { from: 1, to: 1 },
          attackDamage: { from: 30, to: 94 },
          spellCritChance: { from: 0, to: 0 },
          attackCritChance: { from: 5, to: 5 },
          reservation: { from: 30, to: 30 },
        }),
      }),
      requirement: { levels: { 1: { requiredLevel: 1, str: 0, dex: 0, int: 0 }, 20: { requiredLevel: 90, str: 98, dex: 50, int: 0 } } },
    });

    expect(sections(tooltip)[0]).toEqual([
      'Level: {(1}\u2014{20)}',
      'Reservation: {30}{ }[Spirit]',
      'Cooldown Time: {(5.00}\u2014{4.50)}{s (}{(2}\u2014{3)}{ uses)}',
      'Attack Speed: {80}{% of base}',
      'Attack Time: {0.60}{s}',
      'Added Attack Time: {+1.00}{s}',
      '[Critical Hit] Chance: {5.00}{%}',
      'Attack Damage: {(30}\u2014{94)}{%}',
      'Requires: {Level }{(1}\u2014{90)}{, }{(0}\u2014{98)}{ Str, }{(0}\u2014{50)}{ Dex}',
      'Requires: {One Hand Mace}',
    ]);
    expect(tooltip.sections[0]![9]).toEqual([
      { text: 'Requires: ', colour: TOOLTIP_COLOURS.gemTags },
      { text: 'One Hand Mace', colour: TOOLTIP_COLOURS.gemValue },
    ]);
  });

  it('shows a cooldown that stores one use without the uses, and no crit chance at 0', () => {
    const rows = sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { cooldown: 4, storedUses: 1 })] }) }))[0];

    expect(rows).toEqual(['Cooldown Time: {4.00}{s}']);
    expect(sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { cooldown: 4 })] }) }))[0]).toEqual(['Cooldown Time: {4.00}{s}']);
  });

  it('leaves out the requirement of a level the curve lacks, and an attribute the gem never needs', () => {
    expect(sections(gemTip({ gem: gem(), scaling: ARC_SCALING, requirement: { levels: { 1: ARC_REQUIREMENT.levels[1] } } }))[0]).not.toContainEqual(
      expect.stringMatching(/^Requires/),
    );
    expect(sections(gemTip({ gem: gem(), level: 1, requirement: { levels: { 1: ARC_REQUIREMENT.levels[1] } } }))[0]).toEqual([
      'Level: {1}',
      'Requires: {Level }{1}',
    ]);
  });

  it('shows the stat sets of one skill as tabs: each its attack damage, then its lines on the band', () => {
    const tooltip = gemTip({
      gem: gem({ tags: ['Attack'] }),
      scaling: scaling({
        label: 'Main',
        levels: [level(1)],
        range: range({
          stats: ['First'],
          statsMarkup: ['[Fire|First]'],
          attackDamage: { from: 30, to: 94 },
          additionalStatSets: [
            { label: 'Collision', stats: ['Hit'], statsMarkup: ['[Hit]'], attackDamage: { from: 70, to: 254 } },
            { label: 'Bare', stats: ['Plain'], attackDamage: { from: null, to: null } },
            { label: 'Same', stats: ['Wave'], attackDamage: { from: 30, to: 94 } },
          ],
        }),
      }),
    });

    // The first set's attack damage is a row, a later one's under its tab, unless it is the first's.
    expect(sections(tooltip)[0]).toEqual(['Level: {(1}\u2014{20)}', 'Attack Damage: {(30}\u2014{94)}{%}']);
    expect(tooltip.tabsAt).toBe(1);
    expect(tooltip.tabArt).toEqual({ active: DATA.art.gem.tabActive, inactive: DATA.art.gem.tabInactive, divider: 'tab-line' });
    expect(tooltip.tabs?.map(tabText)).toEqual([
      { label: 'Main', sections: [['[First]']] },
      { label: 'Collision', sections: [['Attack Damage: {(70}\u2014{254)}{%}'], ['[Hit]']] },
      { label: 'Bare', sections: [['Plain']] },
      { label: 'Same', sections: [['Wave']] },
    ]);
    expect(tooltip.tabs![1]!.sectionStyles).toEqual([
      { align: 'center', before: 'none' },
      { align: 'center', band: 'gem-band', before: 'none' },
    ]);
    expect(tooltip.tabs![2]!.sectionStyles).toEqual([{ align: 'center', band: 'gem-band', before: 'gap' }]);
    expect(tooltip.tabs![0]!.label).toEqual([{ text: 'Main', colour: TOOLTIP_COLOURS.gemLabel }]);
    // A level's sets, the first named after the gem when the data names it not.
    expect(gemTip({
      gem: gem({ name: 'Own' }),
      scaling: scaling({ levels: [level(1, { stats: [{ text: 'Line', markup: '[Hit|Line]' }], additionalStatSets: [{ label: 'Set', stats: [], attackDamage: 40 }] })] }),
    }).tabs?.map(tabText)).toEqual([
      { label: 'Own', sections: [['[Line]']] },
      { label: 'Set', sections: [['Attack Damage: {40}{%}']] },
    ]);
  });

  it("shows a skill's time by its types, as the game does", () => {
    const time = (types: string[] | null | undefined, castTime: number | null) =>
      sections(gemTip({ gem: gem({ tags: ['Buff'], ...(types !== undefined && { skillTypes: types && { types } }) }), scaling: scaling({ levels: [level(1, { castTime })] }) }))
        .flat()
        .filter((line) => /Time/.test(line));

    expect([time(['Spell'], 1), time(['Spell'], null)]).toEqual([['Cast Time: {1.00}{s}'], ['Cast Time: {Instant}']]);
    // Freezing Mark, Animus Splinters.
    expect([time(['Mark'], 0.5), time(['Meta'], null)]).toEqual([['Use Time: {0.50}{s}'], []]);
    // Wind Dancer, Arctic Armour; Temporal Rift by the type that shows it.
    expect([time(['Persistent'], 1), time(['Spell', 'Persistent'], null), time(['Spell', 'Persistent', 'PersistentShowsCastTime'], 0.1)]).toEqual([[], [], ['Cast Time: {0.10}{s}']]);
    // Gem data without the types: a cast time, none for none.
    expect([time(undefined, 1), time(null, null)]).toEqual([['Cast Time: {1.00}{s}'], []]);
  });

  it("shows several skills as a tab each, in the game's order: a further one with its rows, weapon and description", () => {
    const wave = granted({
      name: 'Arcane Wave',
      description: 'Waves.',
      descriptionMarkup: '[Hit|Waves].',
      weaponRequirement: { text: 'Any Weapon' },
      levels: [level(1, { attackDamage: 110, stats: [{ text: 'Wave' }], qualityRange: ['Wave +(0-1)'] })],
      qualityRange: ['Wave +(0-1)'],
    });
    const supportSkill = granted({
      support: true,
      levels: [level(1, { stats: [{ text: 'Supported' }], additionalStatSets: [{ label: 'X', stats: [{ text: 'Set line' }], attackDamage: null }] })],
    });
    const unnamed = granted({ levels: [level(1, { stats: [{ text: 'Unnamed' }], additionalStatSets: [{ label: 'Second', stats: [{ text: 'Two' }], attackDamage: null }] })] });
    const tooltip = gemTip({
      gem: gem({ name: 'Parry', tags: ['Attack'] }),
      scaling: scaling({
        levels: [level(1, { stats: [{ text: 'Main' }] })],
        grantedSkills: [wave, supportSkill, unnamed],
        displayOrder: [1, 0, 2, 3, 4],
      }),
    });

    expect(tooltip.tabs?.map(tabText)).toEqual([
      { label: 'Arcane Wave', sections: [['Attack Damage: {110}{%}', 'Requires: {Any Weapon}'], ['[Waves].'], ['Wave']] },
      { label: 'Parry', sections: [['Main']] },
      { label: 'Parry', sections: [], tabs: [{ label: 'Parry', sections: [['Unnamed']] }, { label: 'Second', sections: [['Two']] }] },
    ]);
    // A granted support has no tab: its lines come after the tabs, then the quality of every skill.
    expect(sections(tooltip)).toEqual([
      ['Supported', 'Set line'],
      ['{Additional Effects From Quality:}'],
      ['Wave +{(0}\u2014{1)}'],
      ['Skills can be managed in the Skills Panel.'],
    ]);
    expect(tooltip.tabsAt).toBe(0);
  });

  it("shows a further skill's rows by its own kind, not the gem's: a spell gem's attack, an attack gem's spell", () => {
    const rows = (tags: string[], skill: Parameters<typeof level>[1]) =>
      tabText(gemTip({ gem: gem({ tags }), scaling: scaling({ levels: [level(1)], grantedSkills: [granted({ name: 'Granted', levels: [level(1, skill)] })], displayOrder: [0, 1] }) }).tabs![1]!).sections[0];

    expect(rows(['Spell'], { castTime: 1, attackDamage: 45, attackSpeed: 80 })).toEqual(['Attack Speed: {80}{% of base}', 'Attack Damage: {45}{%}']);
    expect(rows(['Attack'], { castTime: 0.5 })).toEqual(['Cast Time: {0.50}{s}']);
    expect(rows(['Spell'], { castTime: 1, attackTime: 0.6 })).toEqual(['Attack Time: {0.60}{s}']);
  });

  it("centres a further skill's rows under its tab, as the game does", () => {
    const tooltip = gemTip({
      gem: gem({ tags: ['Attack'] }),
      scaling: scaling({ levels: [level(1)], grantedSkills: [granted({ name: 'Fragments', levels: [level(1, { attackDamage: 45 })] })], displayOrder: [0, 1] }),
    });

    expect(tooltip.tabs![1]!.sectionStyles[0]).toEqual({ align: 'center', before: 'none' });
  });

  it("names a one-set skill's tab by its set, and leaves out a further skill's weapon the gem's rows already say", () => {
    const tooltip = gemTip({
      gem: gem({ name: 'Freezing Trap', weaponRequirement: { text: 'Trap' } }),
      scaling: scaling({
        label: 'Throw',
        levels: [level(1)],
        grantedSkills: [granted({ name: 'Ice Fragments', label: 'Fragments', labelMarkup: '[Hit|Fragments]', weaponRequirement: { text: 'Trap' }, levels: [level(1, { stats: [{ text: 'Cold' }] })] })],
        displayOrder: [1, 0],
      }),
    });

    // A label's keyword link is kept.
    expect(tooltip.tabs?.map(tabText)).toEqual([{ label: '[Fragments]', sections: [['Cold']] }, { label: 'Throw', sections: [] }]);
  });

  it("draws the game's inline image in a further skill's name", () => {
    const tooltip = gemTip({
      gem: gem({ name: 'Malignant Growth', kind: 'support' }),
      scaling: scaling({
        levels: [level(1)],
        grantedSkills: [granted({
          name: 'Accelerated Growth (Spell)',
          nameMarkup: 'Accelerated Growth (<<support_context_spell>>)',
          levels: [level(1, { stats: [{ text: 'One' }], additionalStatSets: [{ label: 'Two', stats: [], attackDamage: null }] })],
        })],
        displayOrder: [0, 1],
      }),
    });

    expect(tooltip.tabs![1]!.label).toEqual([
      { text: 'Accelerated Growth (', colour: TOOLTIP_COLOURS.gemLabel },
      { text: '', colour: TOOLTIP_COLOURS.gemLabel, image: 'Art/SupportContextTriggerSpell' },
      { text: ')', colour: TOOLTIP_COLOURS.gemLabel },
    ]);
  });

  it('shows the further skills at the level asked for', () => {
    const tooltip = gemTip({
      gem: gem(),
      scaling: scaling({ levels: [level(1)], grantedSkills: [granted({ name: 'Wave', levels: [level(1, { cooldown: 2 }), level(2, { cooldown: 1 })] })], displayOrder: [0, 1] }),
      level: 2,
    });

    expect(tooltip.tabs?.map(tabText)).toEqual([{ label: 'Gem', sections: [] }, { label: 'Wave', sections: [['Cooldown Time: {1.00}{s}']] }]);
  });

  it("spans the levels from the gem's tier where the data gives that range", () => {
    const tooltip = gemTip({
      gem: gem(),
      scaling: scaling({ levels: [level(1, { castTime: 1 }), level(3, { castTime: 0.5 })], range: range({ stats: ['One'] }), tierRange: range({ from: 3, stats: ['Three'] }) }),
    });

    // The cast time is the range's first level's, the tier's.
    expect(sections(tooltip).slice(0, 2)).toEqual([['Level: {(3}\u2014{20)}', 'Cast Time: {0.50}{s}'], ['Three']]);
    // A range whose first level the data lacks reads the skill's first.
    expect(sections(gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { castTime: 1 })], range: range({ from: 2 }) }) }))[0]).toEqual([
      'Level: {(2}\u2014{20)}',
      'Cast Time: {1.00}{s}',
    ]);
  });

  it('keeps an inline image in a stat line whole', () => {
    const tooltip = gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { stats: [{ text: 'Grows (Spell) 2', markup: 'Grows (<<support_context_spell>>) 2' }] })] }) });

    expect(tooltip.sections[0]![0]).toEqual([
      { text: 'Grows (', colour: 'magic' },
      { text: '', colour: 'magic', image: 'Art/SupportContextTriggerSpell' },
      { text: ') ', colour: 'magic' },
      { text: '2', colour: TOOLTIP_COLOURS.gemValue },
    ]);
  });

  it('picks out negative ranges and signed numbers, and leaves a linked word whole', () => {
    const tooltip = gemTip({ gem: gem(), scaling: scaling({ levels: [level(1, { stats: [{ text: '(-49--35)% to +2 Hit 3', markup: '(-49--35)% to +2 [Hit|Hit 3]' }] })] }) });

    expect(tooltip.sections[0]![0]).toEqual([
      { text: '(-49', colour: TOOLTIP_COLOURS.gemValue },
      { text: '\u2014', colour: TOOLTIP_COLOURS.gemMuted },
      { text: '-35)', colour: TOOLTIP_COLOURS.gemValue },
      { text: '% to ', colour: 'magic' },
      { text: '+2', colour: TOOLTIP_COLOURS.gemValue },
      { text: ' ', colour: 'magic' },
      { text: 'Hit 3', colour: 'magic', keyword: 'Hit' },
    ]);
  });

  it('throws for a game text the data lacks, as tooltip data from before gem tooltips does', () => {
    const old = { ...DATA, strings: undefined } as unknown as TooltipData;

    expect(() => gemTip({ gem: gem(), level: 3 }, old)).toThrow('no client string');
    expect(() => gemTip({ gem: gem(), level: 3 }, { ...DATA, strings: {} })).toThrow('no client string');
  });
});

describe("a support gem's skill boxes", () => {
  const PANEL = {
    supportable: [
      { name: 'Herald of Ice', icon: 'Art/HeraldOfIce.dds', grantedSkills: [] },
      { name: 'Wind Dancer', icon: null, grantedSkills: ['Gale Force'] },
      { name: 'Freezing Mark', icon: null, grantedSkills: [null] },
    ],
    unsupportable: [{ name: 'Shard Scavenger', icon: null, grantedSkills: [] }],
  };

  it("draws the player's skills under a support in two boxes, the game's titles, a further skill under its own", () => {
    const tooltip = gemTip({ gem: gem({ kind: 'support' }), supportPanel: PANEL });

    expect(tooltip.panels?.map((panel) => ({
      title: text(panel.title),
      supported: panel.supported,
      rows: panel.rows.map((row) => [text(row.name), row.icon, row.grantedSkills.map(text)]),
    }))).toEqual([
      {
        title: 'Supportable Skills',
        supported: true,
        rows: [['Herald of Ice', 'Art/HeraldOfIce.dds', []], ['Wind Dancer', null, ['Gale Force']], ['Freezing Mark', null, ['']]],
      },
      { title: 'Unsupportable Skills', supported: false, rows: [['Shard Scavenger', null, []]] },
    ]);
    expect(tooltip.panels?.[0]?.title[0]?.colour).toBe(TOOLTIP_COLOURS.panelTitle);
    expect(tooltip.panels?.[0]?.rows[0]?.name[0]?.colour).toBe(TOOLTIP_COLOURS.panelSkill);
    // Each box its half of the game's texture, with the icon square and the branch lines.
    expect(tooltip.panels?.map((panel) => panel.art)).toEqual([
      { box: 'gem-box-supportable', branch: 'gem-box-branch', lastBranch: 'gem-box-last' },
      { box: 'gem-box-unsupportable', branch: 'gem-box-branch', lastBranch: 'gem-box-last' },
    ]);
  });

  it("frames a gem's tooltip, and draws neither frame nor box art with tooltip data from before them", () => {
    expect(gemTip({ gem: gem() }).border).toBe('gem-border');

    const { border, supportBox, ...gemArt } = DATA.art.gem;
    const old = { ...DATA, art: { ...DATA.art, gem: gemArt } };
    const tooltip = gemTip({ gem: gem({ kind: 'support' }), supportPanel: PANEL }, old);

    expect([border, supportBox?.branch]).toEqual(['gem-border', 'gem-box-branch']);
    expect(tooltip.border).toBeUndefined();
    expect(tooltip.panels?.map((panel) => panel.art)).toEqual([undefined, undefined]);
  });

  it("draws no boxes with tooltip data from before their titles, where a gem's tooltip would otherwise throw", () => {
    const strings = Object.fromEntries(Object.entries(DATA.strings).filter(([id]) => id !== 'UnsupportableSkills'));

    expect(gemTip({ gem: gem({ kind: 'support' }), supportPanel: PANEL }, { ...DATA, strings }).panels).toBeUndefined();
  });

  it('draws an empty box too, as the game does, and no boxes for a skill gem or a support given no skills', () => {
    const empty = gemTip({ gem: gem({ kind: 'support' }), supportPanel: { ...PANEL, unsupportable: [] } }).panels;

    expect(empty?.map((panel) => [panel.supported, panel.rows.length])).toEqual([[true, 3], [false, 0]]);
    expect(gemTip({ gem: gem({ kind: 'active' }), supportPanel: PANEL }).panels).toBeUndefined();
    expect(gemTip({ gem: gem({ kind: 'support' }) }).panels).toBeUndefined();
  });
});

describe('clientString', () => {
  it("fills the game's slots, and leaves one with no value as it is", () => {
    expect(clientString('cooldownUses', DATA, '4.00', '2')).toBe('4.00s (2 uses)');
    expect(clientString('cooldownUses', DATA, '4.00')).toBe('4.00s ({1} uses)');
  });
});
