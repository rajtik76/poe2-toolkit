/** A character's skills and supports, on a small set of gems shaped as gem-extractor gives them. */

import { describe, expect, it } from 'vitest';

import { characterSupportProblem, kalguuranLimit, moveProblem, moveSkill, moveSupport, newSkill, panelSkills, skillMoveProblem, socketedSkillProblem, socketSupport, supportCapacity, supportProblem, swapSocketedSkill, unsocketSupport, withSupportSockets } from '../src/index';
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
    Cast: skill(['Buff'], { type: 'meta' }),
    // A meta gem by its class that grants no support takes none.
    Banner: skill(['Buff', 'Spell'], { type: 'meta' }),
    // Granted by a passive, no gem.
    Granted: skill(['Spell'], { origins: ['passive', 'itemBase'] }),
    // One no player gets any more.
    Retired: skill(['Spell'], { origins: [] }),
    Aura: support(['Buff'], ['Aura']),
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
  scaling: {
    Mark: { grantedSkills: [{ name: 'Burst', skillTypes: { types: ['Spell'], minionTypes: [], cannotBeSupported: false }, supportRule: null }] },
    Banner: { grantedSkills: [{ name: 'Whirlwind', skillTypes: { types: ['Attack'], minionTypes: [], cannotBeSupported: false }, supportRule: null }] },
    // Takes the spells, and triggers them.
    Cast: { grantedSkills: [{ name: null, skillTypes: null, supportRule: { requires: ['Spell'], excludes: [], adds: ['Triggered'], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false } }] },
  },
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

describe('a meta gem', () => {
  it('takes the skills its own rule allows, twice the same one too, and no other meta gem', () => {
    expect(supportProblem(DATA, having('Cast'), 0, 'Nova')).toBeNull();
    expect(supportProblem(DATA, having('Cast', 'Nova', 'Hasty'), 2, 'Nova')).toBeNull();
    expect(['Slam', 'Cast', 'Banner'].map((key) => supportProblem(DATA, having('Cast'), 0, key))).toEqual(['unsupported', 'unsupported', 'unsupported']);
    expect(supportProblem(DATA, having('Banner'), 0, 'Nova')).toBe('unsupported');
    // Nor without its scaling.
    expect(supportProblem({ ...DATA, scaling: {} }, having('Cast'), 0, 'Nova')).toBe('unsupported');
    expect(supportProblem(DATA, having('Cast'), 5, 'Nova')).toBe('no-socket');
    // By a further skill it grants, as a support would.
    expect(supportProblem(DATA, having('Cast'), 0, 'Mark')).toBeNull();
  });

  it('judges a skill by itself, whatever supports are beside it, and takes none that is no gem', () => {
    // Burst, a skill Mark's own, is granted here by a support.
    const data = { ...DATA, scaling: { ...DATA.scaling, Aura: DATA.scaling.Mark } };

    expect(supportProblem(data, having('Cast', 'Aura'), 1, 'Slam')).toBe('unsupported');
    expect(['Granted', 'Retired'].map((key) => supportProblem(DATA, having('Cast'), 0, key))).toEqual(['unsupported', null]);
  });

  it('lists the skill and the skills in it for a support\'s tooltip', () => {
    const gems = Object.fromEntries(Object.entries(DATA.gems).map(([key, gem]) => [key, { ...gem, name: `The ${key}`, icon: null }]));
    const list = (skill: SkillInstance) => panelSkills({ gems, scaling: DATA.scaling }, skill).map(({ name, supports }) => [name, supports!.length]);

    expect(list(having('Cast', 'Nova', 'Hasty', 'Gone'))).toEqual([['The Cast', 1], ['The Nova', 2]]);
    expect(list(having('Nova', 'Hasty'))).toEqual([['The Nova', 1]]);
    expect(list(having('Gone'))).toEqual([]);
  });

  it('takes the supports of itself and of the skills in it, with the types it gives them', () => {
    expect(supportProblem(DATA, having('Cast'), 0, 'Aura')).toBeNull();
    expect(supportProblem(DATA, having('Cast'), 1, 'Controlled')).toBe('unsupported');
    expect(supportProblem(DATA, having('Cast', 'Nova'), 1, 'Controlled')).toBeNull();
    expect(supportProblem(DATA, having('Cast', 'Nova'), 1, 'OnTrigger')).toBeNull();
    // Beside one the data lacks.
    expect(['Hasty', 'Nova'].map((key) => supportProblem(DATA, having('Cast', 'Nova', 'Gone'), 3, key))).toEqual([null, null]);
    expect(supportProblem(DATA, having('Cast', 'Nova', 'Controlled'), 2, 'ControlledTwo')).toBe('category');
    // The skill in it is a gem, though an item gives the meta gem.
    expect(supportProblem(DATA, { ...having('Cast', 'Nova'), source: 'item' }, 1, 'GemsOnly')).toBeNull();
  });

  it('gives its skill to another meta gem, not to a skill', () => {
    const skills = [having('Cast', 'Nova'), having('Cast'), having('Slam')];
    const character = { level: 90, attributes: { str: 0, dex: 0, int: 0 } };

    expect(moveSupport(DATA, character, skills, { skill: 0, index: 0 }, { skill: 1, index: 3 })[1]!).toEqual(having('Cast', null, null, null, 'Nova'));
    expect(moveProblem(DATA, character, skills, { skill: 0, index: 0 }, { skill: 2, index: 0 })).toBe('not-support');
    expect(supportCapacity(DATA, character, skills).int.used).toBe(0);
  });
});

describe('swapSocketedSkill', () => {
  const socket = (index: number) => ({ skill: 0, index });
  const slots = [{ ...having('Cast'), supports: ['Nova', 'Hasty', null, 'Gone', null] }, { ...having('Nova', null, 'Controlled'), level: 9 }, null, having('Slam'), { ...having('Nova'), source: 'item' as const }, having('Banner')];

  it('takes a skill out to a free slot and puts one in with its supports, without its level', () => {
    const out = swapSocketedSkill(DATA, slots, socket(0), 2);

    expect(out.skills[0]!.supports).toEqual([null, 'Hasty', null, 'Gone', null]);
    expect([out.skills[2], out.unsocketed]).toEqual([{ gem: 'Nova', supports: [null, null, null, null, null] }, []]);

    const put = swapSocketedSkill(DATA, slots, socket(2), 1);

    expect(put.skills[0]!.supports).toEqual(['Nova', 'Hasty', 'Nova', 'Gone', 'Controlled']);
    expect([put.skills[1], put.unsocketed]).toEqual([null, []]);
    // One for the other.
    expect(swapSocketedSkill(DATA, slots, socket(0), 1).skills[1]).toEqual({ gem: 'Nova', supports: [null, null, null, null, null] });
    expect(put.skills.slice(2)).toEqual(slots.slice(2));
  });

  it("gives the skill's supports the free sockets in their order, and back those that do not go there", () => {
    const put = (meta: SkillInstance, skill: SkillInstance) => {
      const { skills, unsocketed } = swapSocketedSkill(DATA, [meta, skill], socket(0), 1);

      return [skills[0]!.supports, unsocketed];
    };

    // Two sockets for three supports.
    expect(put({ ...having('Cast'), supports: [null, null, null] }, having('Nova', 'Hasty', 'Controlled', 'GemsOnly'))).toEqual([['Nova', 'Hasty', 'Controlled'], ['GemsOnly']]);
    // One of a category there already is passed over, not the one after it.
    expect(put(having('Cast', null, 'ControlledTwo'), having('Nova', 'Controlled', 'Hasty'))).toEqual([['Nova', 'ControlledTwo', 'Hasty', null, null], ['Controlled']]);
  });

  it('says why not', () => {
    const problem = (index: number, slot: number, skill = 0) => socketedSkillProblem(DATA, slots, { skill, index }, slot);

    expect([problem(0, 9), problem(9, 1), problem(0, 1, 2), problem(0, 1, 9)]).toEqual(['no-slot', 'no-socket', 'no-socket', 'no-socket']);
    expect([problem(2, 2), problem(1, 2), problem(3, 2), problem(2, 4)]).toEqual(['empty', 'taken', 'unknown', 'granted']);
    // An attack in one for spells, a meta gem in another and in itself, and a skill in one that is no meta gem.
    expect([problem(2, 3), problem(2, 5), problem(2, 0), problem(1, 1, 3)]).toEqual(['unsupported', 'unsupported', 'unsupported', 'not-support']);
    expect(() => swapSocketedSkill(DATA, slots, socket(1), 2)).toThrow('taken');
  });
});

describe('moveGranted', () => {
  it('moves a skill something grants, or one onto it, and nothing else more', () => {
    const slots = [{ ...having('Nova', 'Hasty'), source: 'item' as const }, having('Slam'), null];
    const problems = (options?: { moveGranted?: boolean }) => [[0, 1], [1, 0], [0, 2], [2, 0], [0, 3]].map(([from, to]) => skillMoveProblem(slots, from!, to!, options));

    expect(problems({ moveGranted: true })).toEqual([null, null, null, 'empty', 'no-slot']);
    expect(problems({})).toEqual(problems());
    expect(problems()).toEqual(['granted', 'granted', 'granted', 'empty', 'no-slot']);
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

describe('moveSupport', () => {
  const place = (skill: number, index: number) => ({ skill, index });
  const skills = [having('Nova', 'Controlled', 'Hasty'), having('Nova', 'ControlledTwo', 'Trigger'), having('Slam', 'Hasty')];
  const problem = (from: ReturnType<typeof place>, to: ReturnType<typeof place>, all = skills) => moveProblem(DATA, { level: 1 }, all, from, to);

  it('moves a support to an empty socket, of its skill or of another', () => {
    expect(moveSupport(DATA, { level: 1 }, skills, place(0, 0), place(0, 4))[0]!.supports).toEqual([null, 'Hasty', null, null, 'Controlled']);

    const moved = moveSupport(DATA, { level: 1 }, skills, place(1, 1), place(0, 2));

    expect(moved.map((each) => each!.supports.slice(0, 3))).toEqual([['Controlled', 'Hasty', 'Trigger'], ['ControlledTwo', null, null], ['Hasty', null, null]]);
    // Those it was given stay as they are, one it does not touch the same.
    expect(skills[1]!.supports[1]).toBe('Trigger');
    expect(moved[2]).toBe(skills[2]);
  });

  it('changes over two supports, in one skill or between two that take them both', () => {
    expect(moveSupport(DATA, { level: 1 }, skills, place(0, 0), place(0, 1))[0]!.supports.slice(0, 2)).toEqual(['Hasty', 'Controlled']);
    // One category in both skills: each leaves room for the other.
    expect(moveSupport(DATA, { level: 1 }, skills, place(0, 0), place(1, 0)).map((each) => each!.supports[0])).toEqual(['ControlledTwo', 'Controlled', 'Hasty']);
  });

  it('says why one cannot go: itself, or the one it would send back', () => {
    expect(problem(place(0, 0), place(1, 2))).toBe('category');
    expect(problem(place(0, 0), place(2, 1))).toBe('unsupported');
    // Hasty would go to Nova, Controlled not to Slam.
    expect(problem(place(2, 0), place(0, 0), [having('Nova', 'Controlled'), skills[1]!, skills[2]!])).toBe('unsupported');
    expect(() => moveSupport(DATA, { level: 1 }, skills, place(0, 0), place(2, 1))).toThrow('the support in socket 0 of skill 0 cannot go to socket 1 of skill 2: unsupported');
  });

  it('says so of a socket there is not, and of an empty one', () => {
    expect([problem(place(0, 9), place(0, 0)), problem(place(0, 0), place(9, 0)), problem(place(0, 3), place(0, 0))]).toEqual(['no-socket', 'no-socket', 'unknown']);
  });

  it('moves none past the sockets its gem may have', () => {
    const six = { ...having('Nova'), supports: ['Controlled', null, null, null, null, 'Hasty'] };

    expect([problem(place(0, 0), place(0, 5), [{ ...six, supports: ['Controlled', null, null, null, null, null] }]), problem(place(0, 0), place(0, 5), [six])]).toEqual(['no-socket', 'no-socket']);
    // Out of there it goes to an empty socket, but sends none back.
    expect([problem(place(0, 5), place(0, 1), [six]), problem(place(0, 5), place(0, 0), [six])]).toEqual([null, 'no-socket']);
    expect(problem(place(0, 0), place(0, 1), [having('Gone', 'Hasty')])).toBe('no-socket');
  });

  it("moves a lineage support, the character's one copy, between skills", () => {
    expect(problem(place(0, 0), place(1, 0), [having('Nova', 'Lineage'), having('Slam')])).toBeNull();
  });
});

describe('moveSkill', () => {
  const granted: SkillInstance = { ...having('Slam'), source: 'item' };
  const slots = [having('Nova', 'Controlled'), null, granted, having('Slam')];

  it('moves a skill with its supports to an empty slot, or changes it over with another', () => {
    expect(moveSkill(slots, 0, 1)).toEqual([null, slots[0], granted, slots[3]]);
    expect(moveSkill(slots, 0, 3)).toEqual([slots[3], null, granted, slots[0]]);
    // Whatever the app keeps of a slot; a place there is not changes nothing.
    expect([moveSkill(['a', 'b'], 1, 0), moveSkill(['a', 'b'], 0, 5), moveSkill(['a', 'b'], 5, 0)]).toEqual([['b', 'a'], ['a', 'b'], ['a', 'b']]);
  });

  it('says why one cannot move', () => {
    expect([[0, 1], [0, 3], [1, 0], [2, 1], [0, 2], [0, 9], [9, 0]].map(([from, to]) => skillMoveProblem(slots, from!, to!))).toEqual([
      null, null, 'empty', 'granted', 'granted', 'no-slot', 'no-slot',
    ]);
  });

  it('passes over an empty slot everywhere else', () => {
    expect(characterSupportProblem(DATA, { level: 1 }, slots, 1, 0, 'Hasty')).toBe('unknown');
    expect(moveSupport(DATA, { level: 1 }, slots, { skill: 0, index: 0 }, { skill: 0, index: 1 })[1]).toBeNull();
    expect(moveProblem(DATA, { level: 1 }, slots, { skill: 0, index: 0 }, { skill: 1, index: 0 })).toBe('no-socket');
    expect(supportCapacity(DATA, { level: 1, attributes: { str: 0, dex: 0, int: 5 } }, slots).int.used).toBe(1);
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
