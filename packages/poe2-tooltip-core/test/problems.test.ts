import type { BuildAllocation } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, checkTooltip, itemProperties, itemSkillLines } from '../src/index.js';
import type { ItemTooltipInput, TooltipData, TooltipInput, TooltipItemGrantedSkill, TooltipRarity, TooltipTree } from '../src/index.js';
import { augment, augmentInput, byIds, DATA, DESCRIPTIONS, gem, gemInput, item, level, mod, node, scaling, sockets } from './fixture.js';
import type { ItemEntriesInput } from './fixture.js';

const FIRE = 'SkillGemPurityOfFire';
const POWER = 'SkillGemPinnacleOfPower';
const fire = { gem: FIRE, name: 'Purity of Fire', icon: null, maxLevel: 20 };
const power = { gem: POWER, name: 'Pinnacle of Power', icon: null, minLevel: 20, maxLevel: 20 };

const MODS = {
  Life: mod([['base_maximum_life', 10, 20]]),
  GrantsFire: mod([], { stats: ['Grants Skill: Purity of Fire'], generationType: 'Suffix', grantedSkills: [fire] }),
};

/** A belt that grants Purity of Fire and Pinnacle of Power itself. */
const BELT = item({ grantedSkills: [fire, power] });

type ItemInput = Extract<TooltipInput, { kind: 'item' }>;

const input = (extra: Partial<ItemEntriesInput> = {}): ItemInput => byIds({ name: 'Belt', item: BELT, mods: MODS, grantedSkills: [], ...extra });
const granting = (...grantedSkills: TooltipItemGrantedSkill[]): ItemInput => input({ grantedSkills });

/** A skill given to an item neither the base nor a mod of which grants it. */
const elsewhere = (...grantedSkills: TooltipItemGrantedSkill[]): ItemInput => input({ item: item(), gems: { [FIRE]: fire }, grantedSkills });

const lines = (given: ItemInput): string[] => buildTooltip(given, DATA).sections.flat().map((line) => line.map((span) => span.text).join(''));

/** What the check says, held to what the tooltip itself carries: the two must never differ. */
function check(given: ItemInput) {
  const checked = checkTooltip(given, DATA);

  expect(checked.canBuild).toBe(true);
  expect(buildTooltip(given, DATA).problems).toEqual(checked.problems);

  return checked.problems;
}

describe('a skill given by its id', () => {
  it('shows over the levels of its gem, or at the level given', () => {
    expect(lines(granting({ gem: FIRE }))).toEqual(['Grants Skill: Level (1-20) Purity of Fire']);
    expect(check(granting({ gem: FIRE }))).toEqual([]);

    for (const level of [1, 18, 20]) {
      expect(lines(granting({ gem: FIRE, level }))).toEqual([`Grants Skill: Level ${level} Purity of Fire`]);
      expect(check(granting({ gem: FIRE, level }))).toEqual([]);
    }
  });

  it.each([0, 21, 66, 99, 1.5, NaN])('has no line at level %s, past the levels of its gem', (level) => {
    const given = elsewhere({ gem: FIRE, level });

    expect(lines(given)).toEqual([]);
    expect(lines({ ...given, showProblems: true })).toEqual([`Invalid skill: ${FIRE}`]);
    expect(check(given)).toEqual([{ severity: 'error', code: 'out-of-range', path: 'grantedSkills[0].level', id: FIRE, value: level, min: 1, max: 20 }]);
  });

  it.each([
    ['its base', granting({ gem: FIRE, level: 66 }), []],
    ['a mod on it', input({ item: item(), explicits: ['GrantsFire'], grantedSkills: [{ gem: FIRE, level: 66 }] }), ['Grants Skill: Purity of Fire']],
  ])('shows over the levels of its gem at a level past them, where %s grants it', (_, given, own) => {
    expect(lines(given)).toEqual(['Grants Skill: Level (1-20) Purity of Fire', ...own]);
    expect(lines({ ...given, showProblems: true })).toEqual(['Grants Skill: Level (1-20) Purity of Fire (!)', ...own]);
    expect(check(given)).toMatchObject([{ severity: 'error', code: 'out-of-range', value: 66 }]);
  });

  it('is held to the levels of its own gem: Pinnacle of Power has 20 alone', () => {
    expect(check(granting({ gem: POWER, level: 20 }))).toEqual([]);
    expect(check(granting({ gem: POWER, level: 18 }))).toEqual([{ severity: 'error', code: 'out-of-range', path: 'grantedSkills[0].level', id: POWER, value: 18, min: 20, max: 20 }]);
  });

  it('is held to them for the highest level the item allows too', () => {
    expect(check(granting({ gem: FIRE, level: 12, maxLevel: 66 }))).toEqual([{ severity: 'error', code: 'out-of-range', path: 'grantedSkills[0].maxLevel', id: FIRE, value: 66, min: 1, max: 20 }]);
  });

  it('shows once where a mod of the item grants it too', () => {
    const given = input({ item: item(), explicits: ['GrantsFire'], grantedSkills: [{ gem: FIRE, level: 18 }] });

    expect(lines(given)).toEqual(['Grants Skill: Level 18 Purity of Fire', 'Grants Skill: Purity of Fire']);
    expect(check(given)).toEqual([]);
  });
});

describe('a skill without an id the data has', () => {
  it('has no line by its name alone', () => {
    const named = { name: 'Purity of Fire', level: 18 } as unknown as TooltipItemGrantedSkill;

    expect(lines(granting(named))).toEqual([]);
    expect(lines({ ...granting(named), showProblems: true })).toEqual(['Invalid skill: missing id']);
    expect(check(granting(named))).toEqual([{ severity: 'error', code: 'missing-id', path: 'grantedSkills[0]' }]);
  });

  it.each(['Nonsense', 'constructor'])('has no line by the unknown id "%s"', (gem) => {
    expect(lines(granting({ gem }))).toEqual([]);
    expect(check(granting({ gem }))).toEqual([{ severity: 'error', code: 'unknown-id', path: 'grantedSkills[0].gem', id: gem }]);
  });
});

describe('a skill neither the base nor a mod of the item grants', () => {
  const given = elsewhere({ gem: FIRE, level: 18 });

  it('shows, with a warning', () => {
    expect(lines(given)).toEqual(['Grants Skill: Level 18 Purity of Fire']);
    expect(check(given)).toEqual([{ severity: 'warning', code: 'unverified-skill', path: 'grantedSkills[0]', id: FIRE }]);
  });

  it('is marked where the problems are shown', () => {
    expect(lines({ ...given, showProblems: true })).toEqual(['Grants Skill: Level 18 Purity of Fire (!)']);
  });
});

describe('a mod the data does not have', () => {
  const given = input({ explicits: ['Life', 'Nonsense', 'constructor'] });

  it('is left out, the rest of the tooltip shown', () => {
    expect(lines(given)).toEqual(['base_maximum_life (10-20)']);
    expect(check(given)).toEqual([
      { severity: 'error', code: 'unknown-id', path: 'explicits[1]', id: 'Nonsense' },
      { severity: 'error', code: 'unknown-id', path: 'explicits[2]', id: 'constructor' },
    ]);
  });

  it('is named among the implicits and the enchantments too', () => {
    expect(check(input({ implicits: ['Gone'], enchants: ['Lost'] }))).toMatchObject([{ path: 'implicits[0]', id: 'Gone' }, { path: 'enchants[0]', id: 'Lost' }]);
  });
});

describe('a mod given another number of values than it has rolls', () => {
  it('is left out, as an unknown one', () => {
    const given = input({ explicits: [{ id: 'Life', values: [1, 2] }, { id: 'Life', values: [12], ranges: [[1, 2], [3, 4]] }] });

    expect(lines(given)).toEqual([]);
    expect(lines({ ...given, showProblems: true })).toEqual(['Invalid mod: Life', 'Invalid mod: Life']);
    expect(check(given)).toEqual([
      { severity: 'error', code: 'wrong-values', path: 'explicits[0].values', id: 'Life', value: 2, min: 1, max: 1 },
      { severity: 'error', code: 'wrong-values', path: 'explicits[1].ranges', id: 'Life', value: 2, min: 1, max: 1 },
    ]);
  });
});

describe('a line of text in place of a mod', () => {
  const warning = (path: string) => ({ severity: 'warning', code: 'unverified-mod', path });
  /** The texts of the lines marked as no known modifier. */
  const marked = (given: ItemInput) => buildTooltip(given, DATA).sections.flat().filter((line) => line.some((span) => span.unrecognised)).map((line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join(''));

  it.each(['normal', 'magic', 'rare', 'unique'] as const)('shows on a %s item, marked as no known modifier, with a warning', (rarity) => {
    const given = input({ rarity, explicits: ['Life', { text: 'Sees all' }] });

    for (const extra of [{}, { advanced: true }, { showProblems: true }]) {
      expect(marked({ ...given, ...extra })).toEqual(['Sees all']);
    }

    expect(lines(given)).toContain('Sees all');
    expect(check(given)).toEqual([warning('explicits[1]')]);
  });

  it('is marked among the implicits and the enchantments too, and with a type or a mark', () => {
    expect(marked(input({ implicits: [{ text: 'One' }], enchants: [{ text: 'Two' }], explicits: [{ text: 'Three', type: 'Unique' }, { text: 'Four', crafted: true }] }))).toEqual(['Two', 'One', 'Three', 'Four']);
  });

  it("does not mark the line in place of a mod left out", () => {
    expect(marked(input({ explicits: ['Nonsense'], showProblems: true }))).toEqual([]);
  });

  it('is no text beside an id: the id is what is on the item', () => {
    const both = (id: string) => input({ explicits: [{ id, text: 'Sees all', values: [15] } as never], descriptions: DESCRIPTIONS });

    expect(lines(both('Life'))).toEqual(['+15 to maximum Life']);
    expect(check(both('Nonsense'))).toEqual([{ severity: 'error', code: 'unknown-id', path: 'explicits[0]', id: 'Nonsense' }]);
  });

  it('shows without a tier that is none', () => {
    const of = (tier: number) => input({ advanced: true, explicits: [{ text: 'Sees all', type: 'Prefix', tier }] });

    expect(lines(of(6))).toEqual(['PrefixT6Sees all']);
    expect(check(of(6))).toEqual([warning('explicits[0]')]);

    for (const tier of [0, 1.5, NaN]) {
      expect(lines(of(tier))).toEqual(['PrefixSees all']);
      expect(check(of(tier))).toEqual([warning('explicits[0]'), { severity: 'error', code: 'out-of-range', path: 'explicits[0].tier', value: tier, min: 1 }]);
    }
  });

  it('needs its text', () => {
    expect(lines(input({ explicits: [{} as never], showProblems: true }))).toEqual(['Invalid mod: missing id']);
    expect(check(input({ explicits: [{} as never] }))).toEqual([{ severity: 'error', code: 'missing-id', path: 'explicits[0]' }]);
  });
});

describe("a base's own implicit the data does not have", () => {
  it('is left out, named as the base has it', () => {
    expect(check(input({ item: item({ implicits: ['Life', 'Gone'] }) }))).toEqual([{ severity: 'error', code: 'unknown-id', path: 'item.implicits[1]', id: 'Gone' }]);
  });
});

describe('the problems shown in the tooltip', () => {
  const given = { ...elsewhere({ gem: FIRE, level: 66 }), explicits: ['Life', 'Nonsense'] };

  it('are not, unless asked for', () => {
    expect(lines(given)).toEqual(['base_maximum_life (10-20)']);
    expect(lines({ ...given, showProblems: false })).toEqual(lines(given));
  });

  it('have a placeholder each, which never writes the level refused', () => {
    expect(lines({ ...given, showProblems: true })).toEqual([`Invalid skill: ${FIRE}`, 'base_maximum_life (10-20)', 'Unknown mod: Nonsense']);
  });

  it('change nothing on a tooltip without any', () => {
    const fine = input({ explicits: ['Life'], grantedSkills: [{ gem: FIRE, level: 18 }] });

    expect(buildTooltip({ ...fine, showProblems: true }, DATA)).toEqual(buildTooltip(fine, DATA));
  });

  it('write an id without the signs of the markup', () => {
    expect(lines(input({ explicits: ['[Hit|<b>{x}'], showProblems: true }))).toEqual(['Unknown mod: Hitbx']);
  });

  it('are listed whether shown or not, all at once', () => {
    const codes = ['out-of-range', 'unknown-id'];

    expect(check(given).map(({ code }) => code).sort()).toEqual(codes);
    expect(check({ ...given, showProblems: true }).map(({ code }) => code).sort()).toEqual(codes);
  });
});

it.each<TooltipRarity>(['normal', 'magic', 'rare', 'unique'])('holds a %s item to the same rules', (rarity) => {
  expect(check({ ...granting({ gem: FIRE, level: 18 }), rarity })).toEqual([]);
  expect(check({ ...granting({ gem: FIRE, level: 66 }), rarity })).toMatchObject([{ code: 'out-of-range' }]);
  expect(check({ ...granting({ gem: 'Nonsense' }), rarity })).toMatchObject([{ code: 'unknown-id' }]);
});

describe('a tooltip that cannot be built', () => {
  const thrown = (given: ItemInput, data: TooltipData): unknown => {
    try {
      buildTooltip(given, data);
    } catch (error) {
      return (error as { problems?: unknown }).problems;
    }

    return 'built';
  };

  it.each<[string, ItemInput, TooltipData, object]>([
    ['without the item', { ...input(), base: undefined as never }, DATA, { code: 'missing-id', path: 'base' }],
    ['of a base the data does not have', { ...input(), base: 'Nonsense' }, DATA, { code: 'unknown-id', path: 'base', id: 'Nonsense' }],
    ['of a unique the data does not have', { ...input(), unique: 'Nonsense' }, DATA, { code: 'unknown-id', path: 'unique', id: 'Nonsense' }],
    ['of a base for a unique', { ...input(), unique: 'Belt' }, DATA, { code: 'unknown-id', path: 'unique', id: 'Belt' }],
    ['without the frame of its rarity', input(), { ...DATA, frames: {} }, { code: 'missing-data', path: 'data.frames', id: 'Normal' }],
    ['without a game text it reads', granting({ gem: FIRE }), { ...DATA, strings: {} }, { code: 'missing-data', path: 'data.strings' }],
  ])('says why %s, and throws the same', (_, given, data, reason) => {
    const checked = checkTooltip(given, data);

    expect(checked.canBuild).toBe(false);
    expect(checked.problems).toMatchObject([{ severity: 'error', ...reason }]);
    expect(thrown(given, data)).toEqual(checked.problems);
  });
});

it('lets an error of the code through, which is no answer about the input', () => {
  const broken = Object.defineProperty(item(), 'dropLevel', { get: () => { throw new RangeError('a bug'); } });

  const given: ItemInput = { ...input(), base: 'Broken', items: { Broken: broken } };

  expect(() => checkTooltip(given, DATA)).toThrow(RangeError);
});

it('gives every reason where the tooltip cannot be built', () => {
  const given = input({ explicits: ['Nonsense', { id: 'Life', values: [12] }] });

  expect(checkTooltip(given, DATA)).toMatchObject({ canBuild: false, problems: [{ code: 'unknown-id' }, { code: 'missing-data', path: 'descriptions', id: 'Life' }] });
});

it('leaves a skill refused out of the skill lines on their own too', () => {
  expect(itemSkillLines(elsewhere({ gem: FIRE, level: 66 }), DATA)).toEqual([]);
  expect(itemSkillLines(elsewhere({ gem: FIRE, level: 18 }), DATA)).toHaveLength(1);
});

describe('the values of a mod', () => {
  // Two mods of one stat are one line.
  const mods = { Mana: mod([['base_maximum_life', 10, 20]]), More: mod([['base_maximum_life', 50, 50]]), Odd: mod([['base_maximum_life', 10, 20], ['hidden', 5, 5]]), Less: mod([['base_maximum_life', -20, -10]]) };
  const rolled = (value: number, extra: Partial<ItemEntriesInput> = {}): ItemInput => input({ mods, descriptions: DESCRIPTIONS, explicits: [{ id: 'Mana', values: [value] }], ...extra });
  const past = (value: number, severity: 'error' | 'warning', path = 'explicits[0].values[0]') => ({ severity, code: 'out-of-range', path, id: 'Mana', value, min: 10, max: 20 });

  it.each([10, 15, 20])('shows %s of a roll of 10 to 20', (value) => {
    expect(lines(rolled(value))).toEqual([`+${value} to maximum Life`]);
    expect(check(rolled(value))).toEqual([]);
  });

  it.each([9, 21, 99999, NaN, Infinity])('leaves out %s of a roll of 10 to 20', (value) => {
    expect(lines(rolled(value))).toEqual([]);
    expect(lines(rolled(value, { showProblems: true }))).toEqual(['Invalid mod: Mana']);
    expect(check(rolled(value))).toEqual([past(value, 'error')]);
  });

  // 78% of 10 and 122% of 20, rounded out: 7 to 25.
  it.each([
    ['a sanctified item', { sanctified: true }],
    ['a corrupted unique', { rarity: 'unique', corrupted: true }],
    ['a unique corrupted twice', { rarity: 'unique', twiceCorrupted: true }],
  ] as const)('are real on %s from 78% to 122% of the roll', (_, extra) => {
    for (const value of [7, 25]) {
      expect(check(rolled(value, extra))).toEqual([]);
    }

    expect(check(rolled(6, extra))).toHaveLength(1);
    expect(check(rolled(26, extra))).toHaveLength(1);
  });

  it('take a roll below zero as far', () => {
    const less = (value: number) => check(input({ mods, descriptions: DESCRIPTIONS, sanctified: true, explicits: [{ id: 'Less', values: [value] }] }));

    expect([-25, -7].flatMap(less)).toEqual([]);
    expect([-26, -6].flatMap(less)).toHaveLength(2);
  });

  it.each([
    ['a unique', { rarity: 'unique' }],
    ['a corrupted item', { rarity: 'rare', corrupted: true }],
  ] as const)('show past the roll on %s, with a warning', (_, extra) => {
    expect(check(rolled(99999, extra))).toEqual([past(99999, 'warning')]);
    expect(lines(rolled(99999, extra))).toContain('+99999 to maximum Life');
    expect(lines(rolled(99999, { ...extra, showProblems: true }))).toContain('+99999 to maximum Life (!)');
    expect(lines(rolled(99999, { ...extra, showProblems: true, advanced: true })).some((line) => line.endsWith('to maximum Life (!)'))).toBe(true);
    // No number at all is wrong on any item.
    expect(check(rolled(NaN, extra))).toMatchObject([{ severity: 'error' }]);
  });

  it('mark the line they are summed in, and a line of its own where the descriptions lack a stat', () => {
    const unique = { rarity: 'unique', showProblems: true } as const;

    expect(lines(rolled(21, { ...unique, explicits: [{ id: 'Mana', values: [21] }, 'More'] }))).toEqual(['+71 to maximum Life (!)']);
    expect(lines(rolled(21, { ...unique, explicits: [{ id: 'Odd', values: [21, 5] }] }))).toEqual(['base_maximum_life (10-20) (!)', 'hidden (5-5) (!)']);
  });

  it("are held to the ranges a unique has of the mod, either end first", () => {
    const own = (value: number, range: [number, number]) => check(rolled(value, { rarity: 'unique', explicits: [{ id: 'Mana', values: [value], ranges: [range] }] }));

    expect(own(35, [30, 40])).toEqual([]);
    expect(own(35, [40, 30])).toEqual([]);
    expect(own(15, [30, 40])).toMatchObject([{ severity: 'warning', value: 15, min: 30, max: 40 }]);
  });

  it('are not held to a roll where they name a passive', () => {
    const named = {
      GrantedPassive: mod([['mod_granted_passive_hash', 0, 0]], { generationType: 'Unique' }),
      Keystone: { ...mod([]), rolls: [{ stat: 'keystone', min: 0, max: 0, passive: true as const }] },
    };
    const given = input({ mods: named, descriptions: DESCRIPTIONS, passives: { 5: { name: 'Conduit' } }, explicits: [{ id: 'Keystone', values: [5] }], enchants: [{ id: 'GrantedPassive', values: [0] }] });

    expect(check(given)).toEqual([]);
    expect(checkTooltip({ ...given, enchants: [{ id: 'GrantedPassive', values: [5] }] }, DATA).problems.filter(({ code }) => code === 'out-of-range')).toEqual([]);
  });
});

describe('a value that stands for a name', () => {
  const descriptions = { stats: { legacy: 0 }, blocks: [{ stats: ['legacy'], lines: ['# "Legacy of {0}" mages_legacy_index 1'], order: 1 }], names: { mages_legacy_index: { 7: '[Jade]' } } };
  const given = (value: number, extra: Partial<ItemEntriesInput> = {}) => input({ mods: { Legacy: mod([['legacy', 0, 0]]) }, descriptions, explicits: [{ id: 'Legacy', values: [value] }], ...extra });

  it('may be any with a name, whatever the roll, and shows it', () => {
    expect(check(given(7))).toEqual([]);
    expect(lines(given(7))).toEqual(['Legacy of Jade']);
    expect(lines(given(7, { mods: { Legacy: mod([['legacy', 1, 14]], { generationType: 'Unique' }) }, advanced: true }))).toEqual(['UniqueULegacy of Jade(...)']);
    // Of a definition whose option fixes it: it is one of all of them still.
    expect(lines(given(7, { mods: { Legacy: mod([['legacy', 1, 14]], { generationType: 'Unique' }) }, advanced: true, explicits: [{ id: 'Legacy', values: [7], ranges: [[7, 7]] }] }))).toEqual(['UniqueULegacy of Jade(...)']);
  });

  it('is not multiplied, as an amount is, on a corrupted unique', () => {
    const legacy = mod([['legacy', 1, 14]], { generationType: 'Unique' });
    const problems = (named: object) => check(given(15, { rarity: 'unique', corrupted: true, mods: { Legacy: { ...legacy, rolls: [{ ...legacy.rolls[0]!, ...named }] } } }));

    expect(problems({ named: true })).toMatchObject([{ severity: 'warning', code: 'out-of-range', value: 15 }]);
    expect(problems({})).toEqual([]);
  });

  it('is held to the roll without one', () => {
    expect(check(given(8))).toMatchObject([{ severity: 'error', code: 'out-of-range', value: 8 }]);
  });
});

describe('a passive a mod names', () => {
  const mods = {
    ...MODS,
    GrantedPassive: mod([['mod_granted_passive_hash', 0, 0]], { generationType: 'Unique' }),
    Keystone: { ...mod([]), rolls: [{ stat: 'keystone', min: 0, max: 0, passive: true as const }] },
  };
  const given = input({ mods, descriptions: DESCRIPTIONS, passives: { 5: { name: 'Conduit' } }, explicits: [{ id: 'Life', values: [15] }, { id: 'Keystone', values: [7] }], enchants: [{ id: 'GrantedPassive', values: [1] }] });

  it('is left out with its mod where the passives lack it, and the rest shows', () => {
    expect(check(given)).toEqual([
      { severity: 'error', code: 'unknown-id', path: 'explicits[1].values[0]', id: '7' },
      { severity: 'error', code: 'unknown-id', path: 'enchants[0].values[0]', id: '1' },
    ]);
    expect(lines(given)).toEqual(['+15 to maximum Life']);
    expect(lines({ ...given, showProblems: true })).toEqual(['Invalid mod: GrantedPassive', '+15 to maximum Life', 'Invalid mod: Keystone']);
  });

  it('stops the tooltip where the input has no passives at all', () => {
    const { passives, ...without } = given;

    expect(passives).toBeDefined();
    expect(checkTooltip(without, DATA)).toMatchObject({ canBuild: false, problems: [{ code: 'missing-data', path: 'passives' }] });
  });
});

describe("an item's quality", () => {
  const mods = { More: mod([['local_maximum_quality_+', 20, 20]]), Set: mod([['local_maximum_quality_is_%', 40, 40]]) };
  const sword = item({ maxQuality: 20, qualityCap: 30, weapon: { damageMin: 10, damageMax: 20, critical: 500, attackTime: 800, reloadTime: 0 } });
  const of = (quality: number, extra: Partial<ItemEntriesInput> = {}): ItemInput => input({ item: sword, mods, quality, descriptions: DESCRIPTIONS, ...extra });
  const past = (value: number, max: number) => [{ severity: 'error', code: 'out-of-range', path: 'quality', value, min: 0, max }];

  it.each([0, 20, 30])('is %s on a base that takes 30', (quality) => {
    expect(check(of(quality))).toEqual([]);
  });

  it.each([31, 999, -5, 2.5, NaN])('is not %s: its row is left out, and the values are without it', (quality) => {
    const without = lines(of(0));

    expect(check(of(quality))).toEqual(past(quality, 30));
    expect(lines(of(quality))).toEqual(without);
    expect(lines(of(quality, { showProblems: true }))).toEqual(['Invalid quality', ...without]);
  });

  it('goes as far as its mods and augments let it', () => {
    const rune = { augment: augment({ effectStats: [{ slot: 'Weapon', stats: [{ stat: 'local_maximum_quality_+', value: 5 }] }] }) };

    expect(check(of(50, { explicits: ['More'] }))).toEqual([]);
    expect(check(of(51, { explicits: ['More'] }))).toEqual(past(51, 50));
    expect(check(of(41, { explicits: [{ id: 'Set', values: [40] }] }))).toEqual(past(41, 40));
    expect(check(of(35, { ...sockets([rune]), augmentSlots: ['Weapon'] }))).toEqual([]);
    expect(check(of(35, { ...sockets([{ ...rune, slots: ['Boots'] }]) }))).toEqual(past(35, 30));
    // One whose slots nothing says may be in any of them; one of older data adds nothing.
    expect(check(of(35, { ...sockets([rune]) }))).toEqual([]);
    expect(check(of(36, { ...sockets([rune]) }))).toEqual(past(36, 35));
    expect(check(of(35, { ...sockets([{ augment: augment() }]), augmentSlots: ['Weapon'] }))).toEqual(past(35, 30));
  });

  it('goes to the cap on a flask only once it is corrupted', () => {
    const flask = item({ maxQuality: 20, qualityCap: 23, classFlags: ['FLASK'] });

    expect(check(of(23, { item: flask, corrupted: true }))).toEqual([]);
    expect(check(of(23, { item: flask }))).toEqual(past(23, 20));
  });

  it('is held to no limit where the data has none of the base', () => {
    expect(check(of(99, { item: item() }))).toEqual([]);
    expect(check(of(-1, { item: item() }))).toEqual([{ severity: 'error', code: 'out-of-range', path: 'quality', value: -1, min: 0 }]);
  });
});

describe('the augments in an item', () => {
  const rune = augment({ name: 'Iron Rune', effects: ['Armour: +5 to Strength'] });
  const given = input({ augments: [{ id: 'Iron' }, { id: 'Nonsense' }, {} as never], augmentData: { Iron: rune }, augmentSlots: ['Armour'] });

  it('show by their ids; one the data does not have, or without an id, is left out', () => {
    expect(lines(given)).toEqual(['+5 to Strength']);
    expect(lines({ ...given, showProblems: true })).toEqual(['+5 to Strength', 'Unknown augment: Nonsense', 'Invalid augment: missing id']);
    expect(check(given)).toEqual([
      { severity: 'error', code: 'unknown-id', path: 'augments[1].id', id: 'Nonsense' },
      { severity: 'error', code: 'missing-id', path: 'augments[2]' },
    ]);
  });

  it('are all unknown without the data', () => {
    expect(check(input({ augments: [{ id: 'Iron' }] }))).toMatchObject([{ code: 'unknown-id' }]);
  });

  it('fail the properties, which have no list to report them in', () => {
    expect(() => itemProperties(given)).toThrow('no augment "Nonsense"');
  });
});

describe('a gem', () => {
  const LEVELS = scaling({ levels: [1, 2, 3, 4].map((at) => level(at)), qualityBonuses: [] });
  const of = (extra: Partial<Parameters<typeof gemInput>[0]> = {}) => gemInput({ gem: gem({ type: 'active', maxLevel: 3, maxQuality: 20 }), scaling: LEVELS, ...extra });
  const rows = (extra: Partial<Parameters<typeof gemInput>[0]>) => buildTooltip(of(extra), DATA).sections.flat().map((line) => line.map((span) => span.text).join(''));
  const wrong = (extra: Partial<Parameters<typeof gemInput>[0]>) => {
    const checked = checkTooltip(of(extra), DATA);

    expect(checked.canBuild).toBe(true);
    expect(buildTooltip(of(extra), DATA).problems).toEqual(checked.problems);

    return checked.problems;
  };
  /** The rows with the problems shown: the same, and the placeholder among them. */
  const shown = (extra: Partial<Parameters<typeof gemInput>[0]>, placeholder: string) => {
    const all = rows({ ...extra, showProblems: true });

    expect(all.filter((row) => row === placeholder)).toHaveLength(1);

    return all.filter((row) => row !== placeholder);
  };
  const past = (path: string, value: number, min: number, max: number) => ({ severity: 'error', code: 'out-of-range', path, id: 'Gem', value, min, max });

  it('is what its data allows', () => {
    expect(wrong({})).toEqual([]);
    expect(wrong({ level: 3, quality: 20 })).toEqual([]);
    expect(wrong({ level: 3, quality: 23, corrupted: true, levelFromCorruption: 1 })).toEqual([]);
    expect(wrong({ level: 1, levelFromGlobalModifiers: 3 })).toEqual([]);
  });

  it.each([0, 4, 66, 1.5, NaN])('shows over its levels at level %s, which it does not have', (at) => {
    expect(wrong({ level: at, levelFromCorruption: 1 })).toEqual([past('level', at, 1, 3)]);
    expect(rows({ level: at })).toEqual(rows({}));
    expect(shown({ level: at }, 'Invalid level')).toEqual(rows({}));
  });

  it.each([[21, {}, 20], [24, { corrupted: true }, 23], [24, { twiceCorrupted: true }, 23], [24, { level: 2, levelFromCorruption: 1 }, 23], [-1, {}, 20], [2.5, {}, 20]] as const)('shows no quality of %s', (quality, extra, max) => {
    expect(wrong({ ...extra, quality })).toEqual([past('quality', quality, 0, max)]);
    expect(rows({ ...extra, quality })).toEqual(rows(extra));
    expect(shown({ ...extra, quality }, 'Invalid quality')).toEqual(rows(extra));
  });

  it('is changed by no more levels than corruption gives, nor than its skill has data for', () => {
    expect(wrong({ level: 1, levelFromCorruption: 2 })).toEqual([past('levelFromCorruption', 2, -1, 1)]);
    expect(wrong({ level: 1, levelFromCorruption: -1 })).toEqual([past('levelFromCorruption', -1, 0, 3)]);
    expect(wrong({ level: 3, levelFromCorruption: 1, levelFromGlobalModifiers: 1 })).toEqual([past('levelFromGlobalModifiers', 1, -3, 0)]);
    expect(wrong({ level: 3, levelFromGlobalModifiers: 0.5 })).toEqual([past('levelFromGlobalModifiers', 0.5, -2, 1)]);
    expect(shown({ level: 3, levelFromGlobalModifiers: 5 }, 'Invalid level')).toEqual(rows({ level: 3 }));
  });

  it('of one fixed level takes any levels of the global modifiers, whole ones, and none of a corruption', () => {
    const fixed = { gem: gem({ type: 'active', minLevel: 3, maxLevel: 3, maxQuality: 20 }) };

    expect(wrong({ ...fixed, levelFromGlobalModifiers: 7 })).toEqual([]);
    expect(wrong({ ...fixed, level: 3, levelFromGlobalModifiers: 7 })).toEqual([]);
    expect(wrong({ ...fixed, levelFromGlobalModifiers: 0.5 })).toEqual([{ severity: 'error', code: 'out-of-range', path: 'levelFromGlobalModifiers', id: 'Gem', value: 0.5 }]);
    expect(wrong({ ...fixed, levelFromCorruption: 1 })).toEqual([past('levelFromCorruption', 1, 0, 0)]);
  });

  it('is held to no limit its data does not say', () => {
    const bare = { gem: gem() };

    expect(checkTooltip(gemInput({ ...bare, level: 99, levelFromCorruption: 2, quality: 99 }), DATA).problems).toEqual([]);
    expect(checkTooltip(gemInput({ ...bare, level: 5, levelFromCorruption: 0.5 }), DATA).problems).toEqual([{ severity: 'error', code: 'out-of-range', path: 'levelFromCorruption', id: 'Gem', value: 0.5 }]);
    expect(checkTooltip(gemInput({ ...bare, quality: -1 }), DATA).problems).toEqual([{ severity: 'error', code: 'out-of-range', path: 'quality', id: 'Gem', value: -1, min: 0 }]);
  });
});

/** A plain passive, one with a pick, an attribute one with an option passive 9 opens, and a quest's reward of two. */
const TREE: TooltipTree = {
  nodes: {
    1: node({ skill: 1, name: 'Plain' }),
    3: node({ skill: 3, name: 'Covenant', isMultipleChoiceVariant: true, options: [{ id: 31, name: 'Blood', stats: [], icon: '' }] }),
    4: node({
      skill: 4, name: 'Attribute', isAttribute: true,
      options: [{ id: 41, name: 'Strength', stats: ['+5 to Strength'], icon: '' }],
      conditionalOptions: [{ id: 42, name: 'Damage', stats: ['5% increased Damage'], icon: '', unlockNodes: [9] }],
    }),
  },
  questRewards: [
    { skill: 40, name: 'Draught', stats: [] },
    { skill: 41, name: 'Draught of Stone', stats: ['Stone'], choiceOf: 40 },
  ],
};

describe('a pick of the build', () => {
  type Pick = Omit<BuildAllocation, 'allocated'> & { allocated?: number[] };

  it.each<[string, 'node' | 'questReward', number, Pick, Pick, object]>([
    ['a passive without picks', 'node', 1, { variantChoices: { 1: 77 } }, {}, { code: 'unknown-id', path: 'allocation.variantChoices[1]', id: '77' }],
    ['a passive without the pick', 'node', 3, { allocated: [3], variantChoices: { 3: 77 } }, { allocated: [3] }, { code: 'unknown-id', path: 'allocation.variantChoices[3]', id: '77' }],
    ['a passive that is no attribute', 'node', 1, { attributeChoices: { 1: 'str' } }, {}, { code: 'unknown-id', path: 'allocation.attributeChoices[1]', id: 'str' }],
    ['an attribute without that one', 'node', 4, { attributeChoices: { 4: 'dex' } }, {}, { code: 'unknown-id', path: 'allocation.attributeChoices[4]', id: 'dex' }],
    ['an attribute without the pick', 'node', 4, { variantChoices: { 4: 77 } }, {}, { code: 'unknown-id', path: 'allocation.variantChoices[4]', id: '77' }],
    [
      'an option its passive does not open', 'node', 4, { attributeChoices: { 4: 'str' }, variantChoices: { 4: 42 } }, { attributeChoices: { 4: 'str' } },
      { code: 'locked-choice', path: 'allocation.variantChoices[4]', id: '42' },
    ],
    ['a quest reward without the pick', 'questReward', 40, { allocated: [40], variantChoices: { 40: 77 } }, { allocated: [40] }, { code: 'unknown-id', path: 'allocation.variantChoices[40]', id: '77' }],
  ])('is left out where the game does not offer it: %s', (_, kind, id, wrong, without, reason) => {
    const given = (allocation: Pick): Extract<TooltipInput, { kind: 'node' | 'questReward' }> => ({ kind, id, tree: TREE, allocation: { allocated: [], ...allocation } });
    const problems = [{ severity: 'error', ...reason }];
    const clean = buildTooltip(given(without), DATA);
    const shown = buildTooltip({ ...given(wrong), showProblems: true }, DATA);
    const pick = (reason as { id: string }).id;

    expect(clean.problems).toEqual([]);
    expect(checkTooltip(given(wrong), DATA)).toEqual({ canBuild: true, problems });
    expect(buildTooltip(given(wrong), DATA)).toEqual({ ...clean, problems });
    expect(shown.sections).toEqual([...clean.sections, [[{ text: `Invalid choice: ${pick}`, colour: 'magic' }]]]);
    expect(shown.sectionStyles?.length).toBe(clean.sectionStyles && shown.sections.length);
  });

  it('of another passive is no problem of this one', () => {
    const allocation: BuildAllocation = { allocated: [], variantChoices: { 3: 77 }, attributeChoices: { 1: 'str' } };

    expect(checkTooltip({ kind: 'node', id: 4, tree: TREE, allocation }, DATA)).toEqual({ canBuild: true, problems: [] });
  });
});

describe('a tooltip of something the data does not have', () => {
  it.each<[string, TooltipInput, object]>([
    ['a gem', { ...gemInput({ gem: gem() }), id: 'Nonsense' }, { code: 'unknown-id', path: 'id', id: 'Nonsense' }],
    ['a gem named as the prototype is', { ...gemInput({ gem: gem() }), id: 'constructor' }, { code: 'unknown-id', id: 'constructor' }],
    ['a gem without an id', { ...gemInput({ gem: gem() }), id: undefined as never }, { code: 'missing-id', path: 'id' }],
    ['an augment', { ...augmentInput({ name: 'Rune', augment: augment() }), id: 'Nonsense' }, { code: 'unknown-id', path: 'id', id: 'Nonsense' }],
    ['a keyword', { kind: 'keyword', id: 'Nonsense' }, { code: 'unknown-id', path: 'id', id: 'Nonsense' }],
    ['a keyword without an id', { kind: 'keyword', id: undefined as never }, { code: 'missing-id', path: 'id' }],
    ['a passive', { kind: 'node', id: 999, tree: TREE }, { code: 'unknown-id', path: 'id', id: '999' }],
    ['a passive named as the prototype is', { kind: 'node', id: 'constructor' as never, tree: TREE }, { code: 'unknown-id', id: 'constructor' }],
    ['a passive without an id', { kind: 'node', id: undefined as never, tree: TREE }, { code: 'missing-id', path: 'id' }],
    ['a quest reward given for a passive', { kind: 'node', id: 40, tree: TREE }, { code: 'unknown-id', path: 'id', id: '40' }],
    ['a quest reward', { kind: 'questReward', id: 999, tree: TREE }, { code: 'unknown-id', path: 'id', id: '999' }],
    ['a quest reward without an id', { kind: 'questReward', id: undefined as never, tree: TREE }, { code: 'missing-id', path: 'id' }],
    ['a passive given for a quest reward', { kind: 'questReward', id: 1, tree: TREE }, { code: 'unknown-id', path: 'id', id: '1' }],
    ['one choice of a quest reward', { kind: 'questReward', id: 41, tree: TREE }, { code: 'unknown-id', path: 'id', id: '41' }],
    ['a quest reward of a tree without them', { kind: 'questReward', id: 40, tree: { nodes: {} } }, { code: 'unknown-id', path: 'id', id: '40' }],
  ])('cannot be built: %s', (_, given, reason) => {
    expect(checkTooltip(given, DATA)).toMatchObject({ canBuild: false, problems: [{ severity: 'error', ...reason }] });
    expect(() => buildTooltip(given, DATA)).toThrow();
  });

  it('has none where it is known, of a kind with no input to check too', () => {
    expect(checkTooltip(augmentInput({ name: 'Rune', augment: augment() }), DATA)).toEqual({ canBuild: true, problems: [] });
    expect(checkTooltip({ kind: 'keyword', id: 'Hit' }, DATA)).toEqual({ canBuild: true, problems: [] });
  });
});

describe('an item given by its ids', () => {
  const items = {
    Belt: item({ name: 'Heavy Belt', flavourText: ['Of the base.'], classLabel: 'Belt' }),
    Inner: item({ name: 'Shown Name', rarity: 'unique', flavourText: ['Of the unique.'], origin: { format: 'Ezomyte {0}' } }),
  };
  const shown = (extra: Partial<ItemTooltipInput>) => {
    const tooltip = buildTooltip({ kind: 'item', items, mods: {}, ...extra }, DATA);
    const text = (line: readonly { text: string }[]) => line.map((span) => span.text).join('');

    return [text(tooltip.title), tooltip.subtitle && text(tooltip.subtitle), ...tooltip.sections.flat().map(text)];
  };

  it('has the names and the texts of the data: a unique its own over its base', () => {
    expect(shown({ base: 'Belt' })).toEqual(['Heavy Belt', undefined, 'Belt', 'Of the base.']);
    expect(shown({ base: 'Belt', unique: 'Inner' })).toEqual(['Shown Name', 'Heavy Belt', 'Ezomyte Belt', 'Of the unique.']);
    // The name of a rare is its own; a unique's is the data's, whatever is given.
    expect(shown({ base: 'Belt', rarity: 'rare', title: 'Doom Visage' }).slice(0, 2)).toEqual(['Doom Visage', 'Heavy Belt']);
    expect(shown({ base: 'Belt', unique: 'Inner', title: 'Nonsense' })[0]).toBe('Shown Name');
  });

  it('is drawn from the unique alone where its base is not known, and without its text where told so', () => {
    expect(shown({ unique: 'Inner' })).toEqual(['Shown Name', undefined, 'Of the unique.']);
    expect(shown({ base: 'Belt', unique: 'Inner', flavourText: null })).toEqual(['Shown Name', 'Heavy Belt', 'Ezomyte Belt']);
  });

  it('is none by a name in place of an id', () => {
    expect(checkTooltip({ kind: 'item', items, mods: {}, base: 'Heavy Belt', unique: 'Shown Name' }, DATA)).toEqual({
      canBuild: false,
      problems: [{ severity: 'error', code: 'unknown-id', path: 'base', id: 'Heavy Belt' }, { severity: 'error', code: 'unknown-id', path: 'unique', id: 'Shown Name' }],
    });
  });
});
