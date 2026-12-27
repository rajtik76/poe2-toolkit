/** The skill scaler against small in-memory tables and description files: the edges a real gem rarely shows. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { createDescriptions } from '../src/descriptions';
import { createSkillScaler } from '../src/skillScaling';
import type { SkillTables } from '../src/skillScaling';

const FILE = 'Data/StatDescriptions/skill_stat_descriptions.csd';

const block = (stat: string, text: string): string[] => ['description', `\t1 ${stat}`, '\t1', `\t\t# "${text}"`];
const pair = (a: string, b: string, text: string): string[] => ['description', `\t2 ${a} ${b}`, '\t1', `\t\t# # "${text}"`];

/** One skill file, and the tables of a skill (granted effect 0, stat set 0) with the rows a test brings. */
function scalerOf(file: string[], tables: Partial<SkillTables>) {
  const source: GgpkSource = {
    table: () => Promise.resolve([]),
    file: (path) => Promise.resolve(path === FILE.toLowerCase() ? new Uint8Array(Buffer.from(file.join('\n'), 'utf16le')) : null),
  };

  return createSkillScaler({
    GrantedEffects: [{ ActiveSkill: 0, StatSet: 0 }],
    GrantedEffectsPerLevel: [],
    ActiveSkills: [{ StatDescription: FILE }],
    GrantedEffectStatSets: [{}],
    GrantedEffectStatSetsPerLevel: [],
    GrantedEffectQualityStats: [],
    GrantedEffectLabels: [],
    Stats: [],
    CostTypes: [],
    ...tables,
  }, createDescriptions(source));
}

const options = { isMeta: false, maxLevel: 20, fallbackLabel: 'Gem' };
const ids = (...names: string[]): { Id: string }[] => names.map((Id) => ({ Id }));

describe('scaleSkill stats of a level', () => {
  it('drops a stat the table does not know, reads a missing value as 0 and sets a flag once', async () => {
    const scale = scalerOf(
      [
        ...pair('float_a', 'float_b', 'Float {0} and {1}'),
        ...pair('extra_a', 'extra_b', 'Extra {0} and {1}'),
        ...pair('const_a', 'const_b', 'Constant {0} and {1}'),
        ...block('flag_test', 'Flag {0}'),
      ],
      {
        Stats: ids('float_a', 'float_b', 'extra_a', 'extra_b', 'const_a', 'const_b', 'flag_test'),
        GrantedEffectStatSets: [{ ConstantStats: [4, 5, 99], ConstantStatsValues: [3], ImplicitStats: [6, 99] }],
        GrantedEffectStatSetsPerLevel: [{
          StatSet: 0, GemLevel: 1, FloatStats: [0, 1, 99], BaseResolvedValues: [5], AdditionalStats: [2, 3, 99], AdditionalStatsValues: [6],
          AdditionalFlags: [6, 99],
        }],
      },
    );
    const skill = await scale(0, options);

    expect(skill?.levels[0]?.stats).toEqual([
      { text: 'Float 5 and 0', min: 5, max: 0 },
      { text: 'Extra 6 and 0', min: 6, max: 0 },
      { text: 'Constant 3 and 0', min: 3, max: 0 },
      { text: 'Flag 1', min: 1, max: 1 },
    ]);
  });

  it('gives a level with no crit chance a crit chance of 0', async () => {
    const scale = scalerOf([], { GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }] });
    const skill = await scale(0, options);

    expect(skill?.levels[0]).toMatchObject({ spellCritChance: 0, attackCritChance: 0, stats: [] });
  });

  it('inherits the first set whole into a later set that ignores nothing', async () => {
    const scale = scalerOf(block('chain_test', 'Chain {0}'), {
      Stats: ids('chain_test'),
      GrantedEffects: [{ ActiveSkill: 0, StatSet: 0, AdditionalStatSets: [1] }],
      GrantedEffectStatSets: [{ ConstantStats: [0], ConstantStatsValues: [2] }, { Label: 0 }],
      GrantedEffectLabels: [{ Id: 'Second', Text: 'Second' }],
      GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }],
    });
    const skill = await scale(0, options);

    expect(skill?.levels[0]?.additionalStatSets?.[0]?.stats).toEqual([{ text: 'Chain 2', min: 2, max: 2 }]);
  });

  it("adds a later set's attack damage to the first one's, or has its own, from the last row it has", async () => {
    const scale = scalerOf([], {
      GrantedEffects: [{ ActiveSkill: 0, StatSet: 0, AdditionalStatSets: [1, 2, 3, 4] }],
      GrantedEffectStatSets: [{}, { Label: 0 }, { Label: 0, UseSetAttackMulti: true }, { Label: 0 }, {}],
      GrantedEffectLabels: [{ Id: 'Vs Dazed', Text: 'Vs Dazed' }],
      GrantedEffectStatSetsPerLevel: [
        { StatSet: 0, GemLevel: 1, BaseMultiplier: 12000 },
        { StatSet: 0, GemLevel: 13, BaseMultiplier: 23000 },
        ...[1, 2, 4].map((StatSet) => ({ StatSet, GemLevel: 1, BaseMultiplier: 6000 })),
      ],
    });
    const skill = await scale(0, options);
    const damage = skill?.levels.map((level) => [level.attackDamage, level.additionalStatSets?.map((set) => set.attackDamage)]);

    // Its own added, its own alone, none of its own; the one without a label is no tab.
    expect(damage).toEqual([[220, [280, 160, 220]], [330, [390, 160, 330]]]);
    expect(skill?.range?.additionalStatSets?.map((set) => set.attackDamage)).toEqual([{ from: 280, to: 390 }, { from: 160, to: 160 }, { from: 220, to: 330 }]);
  });

  it('shows a stat that only the last level of the range has', async () => {
    const scale = scalerOf(block('late_test', 'Late {0}'), {
      Stats: ids('early_test', 'late_test'),
      GrantedEffectStatSetsPerLevel: [
        { StatSet: 0, GemLevel: 1 },
        { StatSet: 0, GemLevel: 2, AdditionalStats: [1], AdditionalStatsValues: [3] },
      ],
    });
    const skill = await scale(0, { ...options, maxLevel: 2 });

    expect(skill?.levels.map((level) => level.stats.map((line) => line.text))).toEqual([[], ['Late 3']]);
    expect(skill?.range?.stats).toEqual(['Late 3']);
  });

  it("keeps the game's keyword links beside the text, on a level and over a range", async () => {
    const scale = scalerOf(block('link_test', 'Deals [Hit|Hits] {0}'), {
      Stats: ids('link_test'),
      GrantedEffectStatSets: [{ ConstantStats: [0], ConstantStatsValues: [4] }],
      GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }, { StatSet: 0, GemLevel: 2 }],
    });
    const skill = await scale(0, { ...options, maxLevel: 2 });

    expect(skill?.levels[0]?.stats).toEqual([{ text: 'Deals Hits 4', markup: 'Deals [Hit|Hits] 4', min: 4, max: 4 }]);
    expect(skill?.range).toMatchObject({ stats: ['Deals Hits 4'], statsMarkup: ['Deals [Hit|Hits] 4'] });
  });
});

describe('scaleSkill costs', () => {
  const costed = {
    CostTypes: [{ Id: 'Mana' }],
    GrantedEffects: [{ ActiveSkill: 0, StatSet: 0, CostTypes: [0] }],
    GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }, { StatSet: 0, GemLevel: 2 }],
    GrantedEffectsPerLevel: [{ GrantedEffect: 0, Level: 1, CostAmounts: [0] }, { GrantedEffect: 0, Level: 2, CostAmounts: [10] }],
  };

  it("shows a cost of 0, and rounds one to a decimal as the game does, a 32-bit float's half either way", async () => {
    const minute = { ...costed, CostTypes: [{ Id: 'ManaPerMinute', FormatText: '{0} Mana per second', Divisor: 60 }] };
    const text = async (raw: number) =>
      (await scalerOf([], { ...minute, GrantedEffectsPerLevel: [{ GrantedEffect: 0, Level: 1, CostAmounts: [raw] }] })(0, { ...options, maxLevel: 1 }))?.levels[0]?.costs[0];

    // Raise Shield, Flameblast 13 and 12, Shield Charge 11, Gathering Storm 13 in the game (1.0.1.2.2); then two exact
    // halves, which go to the even digit: Bonestorm 13 and Perfect Strike 14.
    expect(await Promise.all([0, 1667, 1491, 1371, 1803, 1755, 1545].map(async (raw) => (await text(raw))?.text))).toEqual(
      ['0', '27.8', '24.9', '22.9', '30', '29.2', '25.8'].map((amount) => `${amount} Mana per second`),
    );
    expect((await text(1667))?.amount).toBe(27.78);
  });

  it("gives the seconds an attack takes beyond its weapon's, null for none", async () => {
    const scale = scalerOf([], { ...costed, GrantedEffectsPerLevel: [{ GrantedEffect: 0, Level: 1, AdditionalAttackTime: 650 }, { GrantedEffect: 0, Level: 2 }] });
    const skill = await scale(0, { ...options, maxLevel: 2 });

    expect(skill?.levels.map(({ addedAttackTime }) => addedAttackTime)).toEqual([0.65, null]);
    expect(skill?.range?.addedAttackTime).toEqual({ from: 0.65, to: null });
  });

  it('words a cost type with no format or divisor as the bare amount, and a cost one end lacks as the other', async () => {
    const skill = await scalerOf([], costed)(0, { ...options, maxLevel: 2 });

    expect(skill?.levels.map((level) => level.costs)).toEqual([[{ resource: 'Mana', amount: 0, text: '0' }], [{ resource: 'Mana', amount: 10, text: '10' }]]);
    expect(skill?.range?.costs).toEqual([{ resource: 'Mana', from: 0, to: 10, text: '(0-10)' }]);

    const late = await scalerOf([], { ...costed, GrantedEffectsPerLevel: [costed.GrantedEffectsPerLevel[1]!] })(0, { ...options, maxLevel: 2 });

    expect(late?.range?.costs).toEqual([{ resource: 'Mana', from: null, to: 10, text: '10' }]);
  });
});

describe('scaleSkill quality bonus', () => {
  const quality = (permille: number[], stats: number[]) => ({
    GrantedEffectQualityStats: [{ GrantedEffect: 0, Stats: stats, StatsValuesPermille: permille }],
    GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }],
  });

  it('shows a stat of the same block the skill lacks as 0, and one the file prefixes with base_ at the value the skill gives it', async () => {
    const scale = scalerOf(
      [
        ...pair('quality_a', 'other_a', 'A {0} with {1}'),
        ...pair('quality_b', 'base_other_b', 'B {0} with {1}'),
      ],
      {
        Stats: ids('quality_a', 'quality_b', 'other_b'),
        GrantedEffectStatSets: [{ ConstantStats: [2], ConstantStatsValues: [9] }],
        ...quality([100, 50], [0, 1]),
      },
    );
    const level = (await scale(0, options))?.levels[0];

    expect(level?.qualityStats).toEqual([
      { text: 'A 2 with 0', min: 0, max: 2 },
      { text: 'B 1 with 9', min: 0, max: 1 },
    ]);
    expect(level?.qualityRange).toEqual(['A (0-2) with 0', 'B (0-1) with 9']);
  });

  it('shows a bonus with no value as no line', async () => {
    const level = (await scalerOf(block('quality_a', 'A {0}'), { Stats: ids('quality_a'), ...quality([], [0]) })(0, options))?.levels[0];

    expect(level?.qualityStats).toEqual([]);
    expect(level?.qualityRange).toEqual([]);
  });

  it("keeps the game's keyword links in the bonus, beside the text the player reads", async () => {
    const skill = await scalerOf(block('quality_a', '+{0} to [Hit|Hits]'), { Stats: ids('quality_a'), ...quality([100], [0]) })(0, options);

    expect(skill?.qualityStats).toEqual([{ text: '+2 to Hits', markup: '+2 to [Hit|Hits]', min: 0, max: 2 }]);
    expect(skill?.qualityRange).toEqual(['+(0-2) to Hits']);
    expect(skill?.qualityRangeMarkup).toEqual(['+(0-2) to [Hit|Hits]']);
  });

  it('takes the gem-wide lines from the first level when no level is within the natural max level', async () => {
    const scale = scalerOf(block('quality_a', '+{0} Quality Test'), {
      Stats: ids('quality_a'),
      GrantedEffectQualityStats: [{ GrantedEffect: 0, Stats: [0], StatsValuesPermille: [100] }],
      GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 3 }, { StatSet: 0, GemLevel: 4 }],
    });
    const skill = await scale(0, { ...options, maxLevel: 2 });

    expect(skill?.range).toBeUndefined();
    expect(skill?.qualityStats).toEqual(skill?.levels[0]?.qualityStats);
    expect(skill?.qualityStats).toEqual([{ text: '+2 Quality Test', min: 0, max: 2 }]);
  });
});

describe('scaleSkill tier range', () => {
  const leveled = (levels: number[]) => scalerOf(block('step_test', 'Step {0}'), {
    Stats: ids('step_test'),
    GrantedEffectStatSetsPerLevel: levels.map((GemLevel) => ({ StatSet: 0, GemLevel, AdditionalStats: [0], AdditionalStatsValues: [GemLevel] })),
  });

  it('runs a second range from the gem tier to the max level, beside the one from the first level', async () => {
    const skill = await leveled([1, 2, 3, 4])(0, { ...options, maxLevel: 4, tier: 2 });

    expect(skill?.range).toMatchObject({ from: 1, to: 4, stats: ['Step (1-4)'] });
    expect(skill?.tierRange).toMatchObject({ from: 2, to: 4, stats: ['Step (2-4)'] });
  });

  it('gives no tier range for a tier that is no level inside the range, or no tier at all', async () => {
    const withTier = async (levels: number[], tier: number | null) =>
      (await leveled(levels)(0, { ...options, maxLevel: 4, tier }))?.tierRange;

    await expect(withTier([1, 2, 3, 4], 1)).resolves.toBeUndefined();
    await expect(withTier([1, 2, 3, 4], 4)).resolves.toBeUndefined();
    await expect(withTier([1, 2, 4], 3)).resolves.toBeUndefined();
    await expect(withTier([1, 2, 3, 4], null)).resolves.toBeUndefined();
    expect((await leveled([1, 2, 3, 4])(0, { ...options, maxLevel: 4 }))?.tierRange).toBeUndefined();
  });
});

describe('scaleSkill labels', () => {
  const hidden = { GrantedEffectLabels: [{ Id: 'Hidden', Text: 'Hidden' }], GrantedEffectStatSets: [{ Label: 0 }] };
  const twoLevels = [{ StatSet: 0, GemLevel: 1 }, { StatSet: 0, GemLevel: 2 }];

  it("names a skill whose every set is hidden by the skill's name, else the gem's, and shows no stat lines", async () => {
    const named = await scalerOf([], { ...hidden, ActiveSkills: [{ DisplayedName: 'Bolt', StatDescription: FILE }], GrantedEffectStatSetsPerLevel: twoLevels })(0, { ...options, maxLevel: 2 });
    const unnamed = await scalerOf([], { ...hidden, ActiveSkills: [{ StatDescription: FILE }], GrantedEffectStatSetsPerLevel: twoLevels })(0, { ...options, maxLevel: 2 });

    expect(named?.label).toBe('Bolt');
    expect(unnamed?.label).toBe('Gem');
    expect(named?.levels.map((level) => level.stats)).toEqual([[], []]);
    expect(named?.range?.stats).toEqual([]);
  });

  it("keeps the game's keyword links in a set's label beside the text the player reads", async () => {
    const skill = await scalerOf([], {
      GrantedEffectLabels: [{ Id: 'Matching', Text: 'Growth ([Matching|S])' }],
      GrantedEffectStatSets: [{ Label: 0 }],
      GrantedEffectStatSetsPerLevel: [{ StatSet: 0, GemLevel: 1 }],
    })(0, options);

    expect(skill).toMatchObject({ label: 'Growth (S)', labelMarkup: 'Growth ([Matching|S])' });
  });
});
