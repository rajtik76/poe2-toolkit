import { describe, expect, it } from 'vitest';

import { buildTooltip, checkTooltip, itemSkillLines } from '../src/index.js';
import type { ItemTooltipInput, TooltipData, TooltipInput, TooltipItemGrantedSkill, TooltipRarity } from '../src/index.js';
import { DATA, item, mod } from './fixture.js';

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

const input = (extra: Partial<ItemTooltipInput> = {}): ItemInput => ({ kind: 'item', name: 'Belt', item: BELT, mods: MODS, grantedSkills: [], ...extra });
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
  const given = input({ explicits: [{ text: 'Sees all' }] });

  it('is left out: it has no id', () => {
    expect(lines(given)).toEqual([]);
    expect(lines({ ...given, showProblems: true })).toEqual(['Invalid mod: missing id']);
    expect(check(given)).toEqual([{ severity: 'error', code: 'missing-id', path: 'explicits[0]' }]);
  });

  it("shows on a unique, whose mods the data does not all have, with a warning", () => {
    const unique: ItemInput = { ...given, rarity: 'unique' };

    expect(lines(unique)).toEqual(['Sees all']);
    expect(lines({ ...unique, showProblems: true })).toEqual(['Sees all (!)']);
    expect(check(unique)).toEqual([{ severity: 'warning', code: 'unverified-mod', path: 'explicits[0]' }]);
  });

  it('needs its text there too', () => {
    expect(check(input({ rarity: 'unique', explicits: [{} as never] }))).toEqual([{ severity: 'error', code: 'missing-id', path: 'explicits[0]' }]);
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
    ['without the item', input({ item: undefined as never }), DATA, { code: 'missing-item', path: 'item' }],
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

  expect(() => checkTooltip(input({ item: broken }), DATA)).toThrow(RangeError);
});

it('gives every reason where the tooltip cannot be built', () => {
  const given = input({ explicits: ['Nonsense', { id: 'Life', values: [12] }] });

  expect(checkTooltip(given, DATA)).toMatchObject({ canBuild: false, problems: [{ code: 'unknown-id' }, { code: 'missing-data', path: 'descriptions', id: 'Life' }] });
});

it('leaves a skill refused out of the skill lines on their own too', () => {
  expect(itemSkillLines(elsewhere({ gem: FIRE, level: 66 }), DATA)).toEqual([]);
  expect(itemSkillLines(elsewhere({ gem: FIRE, level: 18 }), DATA)).toHaveLength(1);
});
