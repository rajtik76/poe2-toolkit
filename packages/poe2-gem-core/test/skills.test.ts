/** A character's skills and supports, on a small set of gems shaped as gem-extractor gives them. */

import { describe, expect, it } from 'vitest';

import { characterSupportProblem, kalguuranLimit, newSkill, socketSupport, supportCapacity, supportProblem, unsocketSupport, withSupportSockets } from '../src/index';
import type { CoreGem, GemCoreData, SkillInstance } from '../src/index';

const skill = (types: string[], more: Partial<CoreGem> = {}): CoreGem => ({
  type: 'active',
  skillTypes: { types, minionTypes: [], cannotBeSupported: false },
  supportRule: null,
  families: [],
  lineage: false,
  supportRequirement: null,
  origins: ['uncut'],
  maxSupportSockets: 5,
  ...more,
});

const support = (requires: string[], families: string[], more: Partial<CoreGem> = {}, rule: Partial<NonNullable<CoreGem['supportRule']>> = {}): CoreGem => ({
  type: 'support',
  skillTypes: null,
  supportRule: { requires, excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false, ...rule },
  families: families.map((id) => ({ id })),
  lineage: false,
  supportRequirement: { str: 0, dex: 0, int: 5 },
  origins: ['uncut'],
  maxSupportSockets: 0,
  ...more,
});

const DATA: GemCoreData = {
  gems: {
    Nova: skill(['Spell', 'Area']),
    Slam: skill(['Attack', 'Slam']),
    // A mark that supports nothing of a trigger itself; the skill it grants does.
    Mark: skill(['Mark']),
    Controlled: support(['Spell'], ['Control']),
    ControlledTwo: support(['Spell'], ['Control', 'Other']),
    Hasty: support(['Spell', 'Attack'], [], { supportRequirement: { str: 0, dex: 5, int: 0 } }),
    Trigger: support(['Spell'], ['Trigger'], {}, { adds: ['Triggered'] }),
    OnTrigger: support(['Triggered'], ['OnTrigger']),
    GemsOnly: support([], ['GemsOnly'], {}, { gemsOnly: true }),
    Lineage: support([], ['Lineage'], { lineage: true, supportRequirement: null, origins: ['lineage'] }),
    RuneA: support([], ['RuneA'], { supportRequirement: null, origins: ['remnant'] }),
    RuneB: support([], ['RuneB'], { supportRequirement: null, origins: ['remnant'] }),
  },
  scaling: { Mark: { grantedSkills: [{ name: 'Burst', skillTypes: { types: ['Spell'], minionTypes: [], cannotBeSupported: false } }] } },
  kalguuranSupportLimits: [{ level: 1, count: 1 }, { level: 17, count: 2 }],
};

const having = (gem: string, ...supports: (string | null)[]): SkillInstance => ({ gem, level: 1, supports: Array.from({ length: 5 }, (_, i) => supports[i] ?? null) });

describe('newSkill and withSupportSockets', () => {
  it("gives a gem its most sockets, empty, and none to a gem the data lacks", () => {
    expect(newSkill(DATA, 'Nova', 7)).toEqual({ gem: 'Nova', level: 7, supports: [null, null, null, null, null] });
    expect(newSkill(DATA, 'constructor')).toEqual({ gem: 'constructor', level: 1, supports: [] });
  });

  it('keeps what the first sockets hold, and no more sockets than the gem has', () => {
    expect(withSupportSockets(DATA, having('Nova', 'Hasty', 'Controlled'), 1).supports).toEqual(['Hasty']);
    expect(withSupportSockets(DATA, { gem: 'Nova', level: 1, supports: ['Hasty'] }, 9).supports).toEqual(['Hasty', null, null, null, null]);
    expect(withSupportSockets(DATA, having('Nova'), -1).supports).toEqual([]);
    expect(withSupportSockets(DATA, having('Gone'), 2).supports).toEqual([]);
  });
});

describe('supportProblem', () => {
  it('lets in a support of the skill', () => {
    expect(supportProblem(DATA, having('Nova'), 0, 'Controlled')).toBeNull();
    // In place of itself.
    expect(supportProblem(DATA, having('Nova', 'Controlled'), 0, 'ControlledTwo')).toBeNull();
  });

  it('says what is wrong', () => {
    expect(supportProblem(DATA, having('Nova'), 0, 'Gone')).toBe('unknown');
    expect(supportProblem(DATA, having('Gone'), 0, 'Hasty')).toBe('unknown');
    expect(supportProblem(DATA, having('Nova'), 0, 'Slam')).toBe('not-support');
    expect([5, -1, 0.5].map((index) => supportProblem(DATA, having('Nova'), index, 'Hasty'))).toEqual(['no-socket', 'no-socket', 'no-socket']);
    expect(supportProblem(DATA, having('Slam'), 0, 'Controlled')).toBe('unsupported');
    // A sixth socket, as a made-up link may hold: no gem has one.
    expect(supportProblem(DATA, { ...having('Nova'), supports: [null, null, null, null, null, null] }, 5, 'Hasty')).toBe('no-socket');
  });

  it('keeps two supports of one category, or one gem twice, out of a skill', () => {
    expect(supportProblem(DATA, having('Nova', 'Controlled'), 1, 'ControlledTwo')).toBe('category');
    // Of no category, yet the same gem.
    expect(supportProblem(DATA, having('Nova', 'Hasty'), 1, 'Hasty')).toBe('category');
    // One the data lacks is no rival.
    expect(supportProblem(DATA, having('Nova', 'Gone'), 1, 'Hasty')).toBeNull();
  });

  it('counts the types the other supports add, and the further skills the gem grants', () => {
    expect(supportProblem(DATA, having('Nova'), 1, 'OnTrigger')).toBe('unsupported');
    expect(supportProblem(DATA, having('Nova', 'Trigger'), 1, 'OnTrigger')).toBeNull();
    expect(supportProblem(DATA, having('Mark'), 0, 'Controlled')).toBeNull();
  });

  it("keeps a support that takes only gems out of an item's skill", () => {
    expect(supportProblem(DATA, having('Nova'), 0, 'GemsOnly')).toBeNull();
    expect(supportProblem(DATA, { ...having('Nova'), source: 'item' }, 0, 'GemsOnly')).toBe('unsupported');
    expect(supportProblem(DATA, { ...having('Nova'), source: 'passive' }, 0, 'GemsOnly')).toBeNull();
  });
});

describe('socketSupport and unsocketSupport', () => {
  it('puts a support in and takes it out, the skill it was given left as it is', () => {
    const nova = having('Nova', null, 'Hasty');
    const socketed = socketSupport(DATA, nova, 0, 'Controlled');

    expect(socketed.supports).toEqual(['Controlled', 'Hasty', null, null, null]);
    expect(unsocketSupport(socketed, 1).supports).toEqual(['Controlled', null, null, null, null]);
    expect(nova.supports).toEqual([null, 'Hasty', null, null, null]);
  });

  it('throws for one that does not go there, saying why', () => {
    expect(() => socketSupport(DATA, having('Slam'), 0, 'Controlled')).toThrow('Controlled does not go in socket 0 of Slam: unsupported');
  });
});

describe('characterSupportProblem', () => {
  const problem = (skills: SkillInstance[], at: number, index: number, key: string, character: { level: number; lineageLimit?: number } = { level: 1 }) =>
    characterSupportProblem(DATA, character, skills, at, index, key);

  it("says what is wrong in the skill first, and of a skill the character has not", () => {
    expect(problem([having('Slam')], 0, 0, 'Controlled')).toBe('unsupported');
    expect(problem([having('Slam')], 1, 0, 'Hasty')).toBe('unknown');
    // An ordinary support goes in as many skills as there are.
    expect(problem([having('Nova', 'Hasty'), having('Slam')], 1, 0, 'Hasty')).toBeNull();
  });

  it('allows one copy of a lineage support over all skills, more by its limit', () => {
    const skills = [having('Nova', 'Lineage'), having('Slam')];

    expect(problem(skills, 1, 0, 'Lineage')).toBe('lineage');
    expect(problem(skills, 1, 0, 'Lineage', { level: 1, lineageLimit: 2 })).toBeNull();
    expect(problem(skills, 0, 0, 'Lineage')).toBeNull();
  });

  it("allows as many Kalguuran supports as the character's level", () => {
    const skills = [having('Nova', 'RuneA'), having('Slam')];

    expect(problem(skills, 1, 0, 'RuneB')).toBe('kalguuran');
    expect(problem(skills, 1, 0, 'RuneB', { level: 17 })).toBeNull();
    expect(problem(skills, 0, 0, 'RuneB')).toBeNull();
    expect([0, 1, 16, 17, 90].map((level) => kalguuranLimit(DATA, level))).toEqual([0, 1, 1, 2, 2]);
  });
});

describe('supportCapacity', () => {
  it('counts the supports of each attribute over all the skills, one allowed per 5 points, the Kalguuran ones apart', () => {
    const skills = [having('Nova', 'Controlled', 'Hasty', 'Trigger', 'Gone'), having('Slam', 'Hasty', 'RuneA'), having('Nova', 'Controlled')];

    expect(supportCapacity(DATA, { level: 1, attributes: { str: 9, dex: 10, int: 14 } }, skills)).toEqual({
      str: { used: 0, limit: 1, over: false },
      dex: { used: 2, limit: 2, over: false },
      int: { used: 3, limit: 2, over: true },
      kalguuran: { used: 1, limit: 1, over: false },
    });
  });
});
