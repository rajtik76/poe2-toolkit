/** The support match, against Path of Building's `CalcTools.lua` and the game's "Supportable Skills" panel (1.0.0.4.3). */

import { describe, expect, it } from 'vitest';

import { createSkillTypes } from '../src/skillTypeRows';
import { canSupport, panelSkill, supportPanel, typeExpressionMatches, withSupportTypes } from '../src/skillTypes';
import type { SkillTypes, SupportRule } from '../src/skillTypes';

const skill = (types: string[], extra: Partial<SkillTypes> = {}): SkillTypes => ({ types, minionTypes: [], cannotBeSupported: false, ...extra });
const rule = (requires: string[], extra: Partial<SupportRule> = {}): SupportRule => ({
  requires, excludes: [], adds: [], addsMinion: [], gemsOnly: false, ignoreMinionTypes: false, ...extra,
});

// The game's data on 1.0.0.4.3, as the tooltip of Potent Exposure was compared with it.
const POTENT_EXPOSURE = rule(['Hit', 'Spell', 'DamageOverTime', 'Attack']);
const FREEZING_MARK = skill(['Totemable', 'Multicastable', 'Triggerable', 'Duration', 'UsableWhileMoving', 'Mark', 'Cold', 'Limit', 'UsableWhileMounted', 'Cooldown', 'Buff']);
const CHARGED_MARK_TRIGGER = skill(['Spell', 'Area', 'Hit', 'Triggered', 'Triggerable', 'InbuiltTrigger', 'Duration', 'AreaSpell', 'AttackInPlace', 'SkillGrantedBySupport']);
const PROLONGED_DURATION_III = rule(['Duration'], {
  adds: ['Cooldown', 'SupportedByDurationThree'],
  excludes: ['Cooldown', 'SupportedByDurationThree', 'NOT', 'AND', 'UsedByProxy', 'Persistent', 'Vaal', 'Triggered', 'CannotHaveCooldown'],
});

describe('typeExpressionMatches', () => {
  it('matches any of plain types side by side', () => {
    expect(typeExpressionMatches(['Hit', 'Spell'], ['Spell'])).toBe(true);
    expect(typeExpressionMatches(['Hit', 'Spell'], ['Buff'])).toBe(false);
  });

  it('reads AND, OR and NOT as postfix operators', () => {
    expect(typeExpressionMatches(['Attack', 'Projectile', 'AND'], ['Attack'])).toBe(false);
    expect(typeExpressionMatches(['Attack', 'Projectile', 'AND'], ['Attack', 'Projectile'])).toBe(true);
    expect(typeExpressionMatches(['Attack', 'Spell', 'OR'], ['Spell'])).toBe(true);
    expect(typeExpressionMatches(['Attack', 'Spell', 'OR'], ['Buff'])).toBe(false);
    expect(typeExpressionMatches(['Triggered', 'NOT'], ['Spell'])).toBe(true);
    expect(typeExpressionMatches(['Triggered', 'NOT'], ['Triggered'])).toBe(false);
  });

  it('takes an operator short of values as false, and an empty expression as no match', () => {
    expect(typeExpressionMatches(['AND'], [])).toBe(false);
    expect(typeExpressionMatches(['NOT'], [])).toBe(true);
    expect(typeExpressionMatches([], ['Spell'])).toBe(false);
  });

  it('counts the minion types beside the skill types', () => {
    expect(typeExpressionMatches(['Minion'], ['Spell'], ['Minion'])).toBe(true);
  });
});

describe('canSupport', () => {
  it("lists Freezing Mark as the game does: unsupportable alone, the skill Charged Mark grants it supportable", () => {
    expect(canSupport(POTENT_EXPOSURE, FREEZING_MARK)).toBe(false);
    expect(canSupport(POTENT_EXPOSURE, CHARGED_MARK_TRIGGER)).toBe(true);
  });

  it('supports any skill with no required types, and none that cannot be supported', () => {
    expect(canSupport(rule([]), skill([]))).toBe(true);
    expect(canSupport(rule([]), skill(['Spell'], { cannotBeSupported: true }))).toBe(false);
  });

  it('refuses a skill the excluded types match, the expression read in full', () => {
    // Prolonged Duration III: not a skill that has a cooldown it did not add itself, nor a triggered one.
    expect(canSupport(PROLONGED_DURATION_III, skill(['Duration']))).toBe(true);
    expect(canSupport(PROLONGED_DURATION_III, skill(['Duration', 'Cooldown']))).toBe(false);
    expect(canSupport(PROLONGED_DURATION_III, skill(['Duration', 'Cooldown', 'SupportedByDurationThree']))).toBe(true);
    expect(canSupport(PROLONGED_DURATION_III, skill(['Duration', 'Triggered']))).toBe(false);
  });

  it("reads the excluded types against the skill's own types only", () => {
    expect(canSupport(rule([], { excludes: ['Minion'] }), skill([], { minionTypes: ['Minion'] }))).toBe(true);
  });

  it("reads the required types against the minions' types too, unless the support ignores them", () => {
    const minionSkill = skill(['Minion'], { minionTypes: ['Attack'] });

    expect(canSupport(rule(['Attack']), minionSkill)).toBe(true);
    expect(canSupport(rule(['Attack'], { ignoreMinionTypes: true }), minionSkill)).toBe(false);
  });

  it('keeps a gems-only support off a skill an item grants', () => {
    expect(canSupport(rule([], { gemsOnly: true }), skill([]))).toBe(true);
    expect(canSupport(rule([], { gemsOnly: true }), skill([]), { fromItem: true })).toBe(false);
    expect(canSupport(rule([]), skill([]), { fromItem: true })).toBe(true);
  });
});

describe('withSupportTypes', () => {
  it('adds the types of the supports that apply, and not of those that do not', () => {
    const added = withSupportTypes(skill(['Spell']), [rule(['Spell'], { adds: ['Duration'], addsMinion: ['Minion'] }), rule(['Attack'], { adds: ['Projectile'] })]);

    expect(added).toEqual(skill(['Spell', 'Duration'], { minionTypes: ['Minion'] }));
  });

  it('lets a type one support adds make another apply, whatever their order', () => {
    const needsDuration = rule(['Duration'], { adds: ['Area'] });
    const addsDuration = rule(['Spell'], { adds: ['Duration'] });

    expect(withSupportTypes(skill(['Spell']), [needsDuration, addsDuration]).types).toEqual(['Spell', 'Duration', 'Area']);
    expect(withSupportTypes(skill(['Spell']), [addsDuration, needsDuration]).types).toEqual(['Spell', 'Duration', 'Area']);
  });

  it('leaves the skill it was given as it was', () => {
    const original = skill(['Spell']);

    withSupportTypes(original, [rule(['Spell'], { adds: ['Duration'] })]);

    expect(original).toEqual(skill(['Spell']));
  });

  it('passes the item option on: a gems-only support adds nothing to an item skill', () => {
    expect(withSupportTypes(skill([]), [rule([], { gemsOnly: true, adds: ['Duration'] })], { fromItem: true }).types).toEqual([]);
  });
});

describe('supportPanel', () => {
  const WIND_DANCER = skill(['Buff', 'HasReservation', 'OngoingSkill', 'Persistent', 'GainsStages', 'AttackInPlace']);
  const GALE_FORCE = skill(['Attack', 'Hit', 'Triggered', 'InbuiltTrigger', 'Triggerable', 'Area', 'Cooldown']);
  const HERALD_OF_ICE = skill(['Buff', 'HasReservation', 'Area', 'Cold', 'Attack', 'Hit', 'Herald']);
  const SHARD_SCAVENGER = skill(['OngoingSkill', 'HasReservation', 'Buff', 'Persistent', 'Cold', 'Lightning', 'Physical', 'Fire']);

  it("splits the player's skills as Potent Exposure's tooltip did in the game, a skill's further ones under it only when it is not taken", () => {
    expect(supportPanel(POTENT_EXPOSURE, [
      { name: 'Herald of Ice', icon: 'Art/HeraldOfIce.dds', skillTypes: HERALD_OF_ICE, grantedSkills: [{ name: 'Shards', skillTypes: GALE_FORCE }] },
      { name: 'Wind Dancer', skillTypes: WIND_DANCER, grantedSkills: [{ name: 'Gale Force', skillTypes: GALE_FORCE }, { name: 'Calm', skillTypes: WIND_DANCER }] },
      { name: 'Shard Scavenger', skillTypes: SHARD_SCAVENGER },
      // Charged Mark socketed in it: its trigger has no name.
      { name: 'Freezing Mark', skillTypes: FREEZING_MARK, grantedSkills: [{ name: null, skillTypes: CHARGED_MARK_TRIGGER }] },
      { name: 'Freezing Mark', skillTypes: FREEZING_MARK },
    ])).toEqual({
      supportable: [
        { name: 'Herald of Ice', icon: 'Art/HeraldOfIce.dds', grantedSkills: [] },
        { name: 'Wind Dancer', icon: null, grantedSkills: ['Gale Force'] },
        { name: 'Freezing Mark', icon: null, grantedSkills: [null] },
      ],
      unsupportable: [
        { name: 'Shard Scavenger', icon: null, grantedSkills: [] },
        { name: 'Freezing Mark', icon: null, grantedSkills: [] },
      ],
    });
  });

  it('counts the types the socketed supports add, and the item option', () => {
    const needsDuration = rule(['Duration']);

    expect(supportPanel(needsDuration, [{ name: 'Spark', skillTypes: skill(['Spell']), supports: [rule(['Spell'], { adds: ['Duration'] })] }]).supportable).toHaveLength(1);
    expect(supportPanel(rule([], { gemsOnly: true }), [{ name: 'Item Skill', skillTypes: skill([]) }], { fromItem: true }).unsupportable).toHaveLength(1);
    expect(supportPanel(needsDuration, [{ name: 'Nothing', skillTypes: null }]).unsupportable).toHaveLength(1);
  });
});

describe('panelSkill', () => {
  const gem = (name: string, extra: { skillTypes?: SkillTypes | null; supportRule?: SupportRule | null } = {}) => ({
    name, icon: `Art/${name}.dds`, skillTypes: null, supportRule: null, ...extra,
  });
  const DATA = {
    gems: {
      'Metadata/Items/Gem/SkillGemFreezingMark': gem('Freezing Mark', { skillTypes: FREEZING_MARK }),
      'Metadata/Items/Gems/SupportGemChargedMark': gem('Charged Mark', { supportRule: rule(['Mark']) }),
      SupportGemDuration: gem('Prolonged Duration', { supportRule: rule(['Duration'], { adds: ['Area'] }) }),
      'Metadata/Items/Gems/SkillGemSpark': gem('Spark', { skillTypes: skill(['Spell', 'Hit']) }),
    },
    scaling: {
      'Metadata/Items/Gem/SkillGemFreezingMark': { grantedSkills: [] },
      'Metadata/Items/Gems/SupportGemChargedMark': { grantedSkills: [{ name: null, skillTypes: CHARGED_MARK_TRIGGER }, { name: null, skillTypes: null }] },
    },
  };

  it('reads a skill gem with its supports as supportPanel does: its types, the skills it and its supports grant, their rules', () => {
    expect(panelSkill(DATA, 'Metadata/Items/Gem/SkillGemFreezingMark', ['Metadata/Items/Gems/SupportGemChargedMark', 'SupportGemDuration', 'Missing'])).toEqual({
      name: 'Freezing Mark',
      icon: 'Art/Freezing Mark.dds',
      skillTypes: FREEZING_MARK,
      grantedSkills: [{ name: null, skillTypes: CHARGED_MARK_TRIGGER }, { name: null, skillTypes: null }],
      supports: [rule(['Mark']), rule(['Duration'], { adds: ['Area'] })],
    });
    // Its trigger lists Freezing Mark as Potent Exposure's, as in the game.
    expect(supportPanel(POTENT_EXPOSURE, [panelSkill(DATA, 'Metadata/Items/Gem/SkillGemFreezingMark', ['Metadata/Items/Gems/SupportGemChargedMark'])!]).supportable[0]?.grantedSkills).toEqual([null]);
  });

  it('takes a gem with no scaling and no supports, and gives null for a key the data does not have', () => {
    expect(panelSkill(DATA, 'Metadata/Items/Gems/SkillGemSpark')).toMatchObject({ name: 'Spark', grantedSkills: [], supports: [] });
    expect(panelSkill(DATA, 'Nope')).toBeNull();
    expect(panelSkill(DATA, 'constructor')).toBeNull();
    expect(panelSkill(DATA, 'Metadata/Items/Gems/SkillGemSpark', ['constructor'])?.supports).toEqual([]);
    // A skill gem socketed as a support brings no rule, and an entry the scaling holds empty no skills.
    expect(panelSkill({ ...DATA, scaling: { 'Metadata/Items/Gems/SkillGemSpark': undefined } }, 'Metadata/Items/Gem/SkillGemFreezingMark', ['Metadata/Items/Gems/SkillGemSpark'])).toMatchObject({ grantedSkills: [], supports: [] });
  });
});

describe('createSkillTypes', () => {
  const { skillTypes, supportRule } = createSkillTypes([{ Id: 'Spell' }, {}]);

  it('gives a missing row neither types nor a rule', () => {
    expect([skillTypes(undefined, undefined), supportRule(undefined)]).toEqual([null, null]);
  });

  it('gives a skill with no active skill row no types, and keeps a type with no id in its place', () => {
    expect(skillTypes({}, undefined)).toEqual(skill([]));
    expect(skillTypes({}, { ActiveSkillTypes: [0, 1, 9] })).toEqual(skill(['Spell', '#1', '#9']));
    // Kept, the operator still pairs the values it was written for, and the rule never empties into "any skill".
    expect(supportRule({ IsSupport: true, AllowedActiveSkillTypes: [1, 0, 1] })?.requires).toEqual(['#1', 'Spell', '#1']);
  });
});
