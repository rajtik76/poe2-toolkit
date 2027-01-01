/** Self-contained unit tests: the mod build is exercised against a small in-memory {@link GgpkSource} - tables plus a minimal UTF-16 `.csd` - so the suite needs no network or local GGPK extract. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { statIndexOf, renderBlock } from '@poe2-toolkit/stat-descriptions';
import { describe, expect, it } from 'vitest';


import { buildModDescriptions, buildMods } from '../src/buildMods';
import { buildBones, buildModIcons, extractMods, modLadders } from '../src/index';
import type { ModData } from '../src/index';
import { buildValueNames } from '../src/valueNames';

/** A stat-description file the engine can parse. */
const CSD = [
  'description',
  '\t1 add_str',
  '\t1',
  '\t\t# "+{0} to Strength"',
  'description',
  '\t1 phys_pct',
  '\t1',
  '\t\t# "{0}% increased [Physical] Damage"',
  'description',
  '\t2 add_min add_max',
  '\t1',
  '\t\t# # "Adds {0} to {1} Fire Damage"',
  'description',
  '\t1 cond',
  '\t2',
  '\t\t1|# "{0}% increased Foo"',
  '\t\t#|0 "{0}% reduced Foo" negate 1',
  'description',
  '\t1 neg_stat',
  '\t1',
  '\t\t# "{0}% reduced Bar" negate 1',
  'description',
  '\t1 cap',
  '\t2',
  '\t\t#|99 "{0}% Capped"',
  '\t\t# ""',
  'description',
  '\t1 fire_res',
  '\t2',
  '\t\t1|# "+{0}% to Fire Resistance"',
  '\t\t#|-1 "{0}% reduced Fire Resistance" negate 1',
  'description',
  '\t1 charm_slots',
  '\t2',
  '\t\t1 "{0:+d} Charm Slot"',
  '\t\t2|# "{0:+d} Charm Slots"',
  '',
].join('\n');

const TABLES: Record<string, TableRow[]> = {
  Stats: [
    { Id: 'add_str', IsScalable: true }, { Id: 'phys_pct', IsScalable: false }, { Id: 'add_min' }, { Id: 'add_max' },
    { Id: 'cond' }, { Id: 'neg_stat' }, { Id: 'cap' }, { Id: 'fire_res' }, { Id: 'charm_slots' },
  ],
  Tags: [
    { Id: 'ring' }, { Id: 'default' }, { Id: 'weapon' },
    { Id: 'attribute', DisplayString: 'Attribute' }, { Id: 'strength_scaling', DisplayString: '' }, { Id: 'attack', DisplayString: 'Attack' },
  ],
  ModFamily: [{ Id: 'Strength' }, { Id: 'PhysicalDamage' }],
  ModType: [
    { Name: 'Strength' }, { Name: 'PhysicalDamagePercent' }, { Name: 'FireDamage' },
    { Name: 'StrengthFlat' }, { Name: 'CondGroup' }, { Name: 'NegGroup' }, {},
  ],
  ItemClasses: [{ Id: 'Ring' }, { Id: 'Amulet' }, { Id: 'Wand' }, {}],
  EssenceTargetItemCategories: [
    { ItemClasses: [0, 1] },
    // An item class row without an id and a bad index are left out.
    { ItemClasses: [2, 3, 9] },
  ],
  EssenceMods: [
    // The mod and its outcomes go on the category's classes; the mod its own tooltip shows does not.
    { TargetItemCategory: 0, Mod: 3, DisplayMod: 4, OutcomeMods: [1] },
    // A second category adds its classes, each once; a row without a mod, or without a category or with a bad one, adds none.
    { TargetItemCategory: 1, Mod: 3, OutcomeMods: [3] },
    { TargetItemCategory: null, Mod: 14 },
    { TargetItemCategory: 7, Mod: 14 },
    { TargetItemCategory: 0, Mod: null },
  ],
  // Row 5 (CondMod) is a Ruby's prefix twice and a Time-Lost Diamond's suffix, row 6 (NegMod) an Emerald's.
  LiquidEmotionOutcomes: [
    { RadiusJewel: 0, RubyPrefix: 5, RubySuffix: null, EmeraldSuffix: 6 },
    { RadiusJewel: 0, RubyPrefix: 5 },
    { RadiusJewel: 1, DiamondSuffix: 5 },
  ],
  // Row 11 (Desecrated) grants two skills, one with an icon a decoder lacks; a row without a mod or a skill, or with a gem
  // that names no skill, grants none.
  ModGrantedSkills: [
    { Mod: 11, Skill: 0 },
    { Mod: 11, Skill: 1 },
    { Mod: null, Skill: 0 },
    { Mod: 13, Skill: null },
    { Mod: 13, Skill: 2 },
  ],
  SkillGems: [
    { BaseItemType: 0, GemEffects: [0], ItemExperienceType: 1 },
    { BaseItemType: 1, GemEffects: [1], ItemExperienceType: 1 },
    { BaseItemType: null, GemEffects: [0] },
  ],
  BaseItemTypes: [
    { Id: 'Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh' },
    { Id: 'Metadata/Items/Gems/SkillGemCastOnBlock' },
    { Id: 'Metadata/Items/Currency/Gnawed', Name: 'Gnawed Collarbone' },
    { Id: 'Metadata/Items/Currency/Altered', Name: 'Altered Collarbone' },
    { Id: 'Metadata/Items/Currency/Ancient', Name: 'Ancient Collarbone' },
  ],
  AbyssBenchTicketTypes: [
    // A class row without an id and a bad index are left out.
    { BaseItemType: 2, UsableOnItemClasses: [0, 1, 3, 9], MaximumItemLevel: 64, MinimumModLevel: 0, Tag: null },
    { BaseItemType: 3, UsableOnItemClasses: [0], MaximumItemLevel: 0, MinimumModLevel: 0, Tag: 0 },
    // A tag past the table, and no classes.
    { BaseItemType: 4, MinimumModLevel: 40, Tag: 99 },
    // No base item, one past the table, one without a name.
    { BaseItemType: null },
    { BaseItemType: 9 },
    { BaseItemType: 0 },
  ],
  GemEffects: [{ GrantedEffect: 0 }, { GrantedEffect: 1 }],
  GrantedEffects: [{ ActiveSkill: 0 }, { ActiveSkill: 1 }],
  ActiveSkills: [
    { DisplayedName: 'Herald of Ash', Icon_DDSFile: 'Art/2DArt/SkillIcons/HeraldOfAshSkill.dds' },
    { DisplayedName: 'Cast on Block', Icon_DDSFile: 'Art/2DArt/SkillIcons/Missing.dds' },
  ],
  ItemExperiencePerLevel: [{ ItemExperienceType: 1, ItemCurrentLevel: 1 }, { ItemExperienceType: 1, ItemCurrentLevel: 2 }],
  Mods: [
    // Same group as StrengthTier2 -> tier ladder. Invalid family index 9 is dropped.
    {
      Id: 'StrengthTier1', Name: 'of the Brute', Domain: 1, GenerationType: 2, ModType: 0, Families: [0, 9], Level: 1, SpawnLevel_Override: 0, RadiusJewelType: 3,
      Stat1: 0, Stat1Value: [5, 8], SpawnWeight_Tags: [0, 1], SpawnWeight_Values: [1, 0],
      // A tag without a display string is the game's own; a repeat and a bad index are left out.
      ImplicitTags: [3, 4, 5, 3, 99],
    },
    {
      Id: 'StrengthTier2', Name: 'of the Wrestler', Domain: 1, GenerationType: 2, ModType: 0, Families: [0], Level: 11, SpawnLevel_Override: 30, RadiusJewelType: 1,
      Stat1: 0, Stat1Value: [9, 12], SpawnWeight_Tags: [0, 1], SpawnWeight_Values: [1, 0],
    },
    // Invalid spawn tag index 9 is dropped from the gates.
    {
      Id: 'PhysPct', Name: 'Merciless', Domain: 1, GenerationType: 1, ModType: 1, Families: [1], Level: 82, RadiusJewelType: 2,
      Stat1: 1, Stat1Value: [170, 179], SpawnWeight_Tags: [2, 9, 1], SpawnWeight_Values: [1, 5, 0],
    },
    // Two-stat added-damage block; a blank name becomes null.
    {
      Id: 'AddedFire', Name: '', Domain: 1, GenerationType: 1, ModType: 2, Families: [], Level: 1,
      Stat1: 2, Stat1Value: [1, 2], Stat2: 3, Stat2Value: [4, 5], SpawnWeight_Tags: [2, 1], SpawnWeight_Values: [1, 0],
    },
    // Fixed roll (min == max) renders plain; invalid stat ref and value-less ref are dropped.
    {
      Id: 'FixedStr', Domain: 1, GenerationType: 1, ModType: 3, Level: 5,
      Stat1: 0, Stat1Value: [10, 10], Stat2: 9, Stat2Value: [1, 1], Stat3: 1,
    },
    // Value-dependent variant: min picks "reduced", max picks "increased" -> merge falls back to the max line.
    {
      Id: 'CondMod', Name: 'Weird', Domain: 3, GenerationType: 5, ModType: 4, Level: 1,
      Stat1: 4, Stat1Value: [-5, 10], SpawnWeight_Tags: [1], SpawnWeight_Values: [1],
    },
    // Negated range -> reversed order, so the range still reads low-to-high.
    {
      Id: 'NegMod', Domain: 1, GenerationType: 1, ModType: 5, Level: 1,
      Stat1: 5, Stat1Value: [5, 10], SpawnWeight_Tags: [1], SpawnWeight_Values: [1],
    },
    // Max value hides its line (empty-text variant) while min renders -> the min
    // line is kept. Shares NegMod's group at the same level -> tier tie-break by id.
    {
      Id: 'CapMod', Domain: 1, GenerationType: 1, ModType: 5, Level: 1,
      Stat1: 6, Stat1Value: [5, 100], SpawnWeight_Tags: [1], SpawnWeight_Values: [1],
    },
    // A range rising from 0 under lines that leave 0 out (1|#, #|-1) keeps its line.
    { Id: 'ZeroStartRes', Domain: 1, GenerationType: 1, Level: 1, Stat1: 7, Stat1Value: [0, 10] },
    // A zero end takes the other end's line, so singular/plural templates don't split the range.
    { Id: 'ZeroStartCharms', Domain: 1, GenerationType: 1, Level: 1, Stat1: 8, Stat1Value: [0, 2] },
    // A roll fixed at 0 grants nothing and shows no line; the other stat still renders.
    { Id: 'ZeroRes', Domain: 1, GenerationType: 1, Level: 1, Stat1: 7, Stat1Value: [0, 0], Stat2: 0, Stat2Value: [3, 3] },
    // Domain 28 holds the desecrated mods.
    { Id: 'Desecrated', Domain: 28, GenerationType: 2, Level: 1, Stat1: 0, Stat1Value: [5, 8], SpawnWeight_Tags: [0], SpawnWeight_Values: [1] },
    // No stats and no group -> empty stats/rolls, null group/tier; null domain -> "Unknown".
    { Id: 'Blank', Name: 'Blank', Domain: null, GenerationType: 1, Level: 1 },
    // Edge fallbacks: enum holes -> numeric string; a name-less ModType -> null group
    // (so null tier); no level -> 0; a spawn tag with no matching value -> weight 0.
    {
      Id: 'NoName', Domain: 6, GenerationType: 12, ModType: 6,
      SpawnWeight_Tags: [0, 1], SpawnWeight_Values: [1],
    },
    // Grouped but with no domain / generation type -> those fall out of the tier
    // key, and both enums read as "Unknown". Alone in its ladder, so tier 1.
    { Id: 'NullDG', ModType: 0, Level: 1 },
    // Skipped: empty id, then a duplicate id (first row wins).
    { Id: '', Domain: 1, GenerationType: 1, Level: 1 },
    { Id: 'StrengthTier1', Name: 'Impostor', Domain: 1, GenerationType: 1, Level: 99 },
  ],
};

function fakeSource(csd: string | null = CSD): GgpkSource {
  return {
    table: (name: string) => Promise.resolve(TABLES[name] ?? []),
    file: (path: string) =>
      Promise.resolve(
        csd !== null && path === 'data/statdescriptions/stat_descriptions.csd'
          ? new Uint8Array(Buffer.from(csd, 'utf16le'))
          : null,
      ),
  };
}

describe('buildMods', () => {
  it('maps a mod with its name, enums, group, level, ranged stat and spawn gates', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.StrengthTier1).toEqual({
      name: 'of the Brute',
      domain: 'Item',
      domainId: 1,
      generationType: 'Suffix',
      group: 'Strength',
      tier: 1,
      level: 1,
      spawnLevel: 1,
      stats: ['+(5-8) to Strength'],
      statsMarkup: ['+(5-8) to Strength'],
      rolls: [{ stat: 'add_str', min: 5, max: 8, displayMin: 5, displayMax: 8 }],
      families: ['Strength'],
      spawnWeights: [{ tag: 'ring', weight: 1 }, { tag: 'default', weight: 0 }],
      tags: ['Attribute', 'Attack'],
      tagIds: ['attribute', 'strength_scaling', 'attack'],
      desecrated: false,
    });
  });

  it("gives the item level a mod goes on from: its override where it has one, else its level", async () => {
    const mods = await buildMods(fakeSource());

    expect([mods.StrengthTier1, mods.StrengthTier2, mods.PhysPct].map((mod) => [mod!.level, mod!.spawnLevel])).toEqual([[1, 1], [11, 30], [82, 82]]);
  });

  it('throws for tables decoded before the override was read; an empty table has no mods', async () => {
    const source = fakeSource();
    const withMods = (rows: TableRow[]): GgpkSource => ({ ...source, table: (name) => (name === 'Mods' ? Promise.resolve(rows) : source.table(name)) });

    await expect(buildMods(withMods([{ Id: 'Old', Level: 1 }]))).rejects.toThrow('Mods has no SpawnLevel_Override column: decode the tables again');
    expect(await buildMods(withMods([]))).toEqual({});
  });

  it('marks the rolls the game never scales, and throws for tables decoded before the column was read', async () => {
    const source = fakeSource();
    const mods = await buildMods(source);
    const old = { ...source, table: (name: string) => (name === 'Stats' ? Promise.resolve([{ Id: 'add_str' }]) : source.table(name)) };

    expect(mods.PhysPct!.rolls).toEqual([expect.objectContaining({ stat: 'phys_pct', scalable: false })]);
    expect(mods.StrengthTier1!.rolls[0]).not.toHaveProperty('scalable');
    await expect(buildMods(old)).rejects.toThrow('Stats has no IsScalable column: decode the tables again');
  });

  it("says which of the item's other mods a roll raises", async () => {
    const source = fakeSource();
    // `cond` raises the implicits and explicits of one tag, `neg_stat` every prefix, `cap` every suffix, `phys_pct` no mod.
    const effects = [
      { Stat: 4, Tags: [3], ApplyToImplicit: true, ApplyToExplicit: true, Multiplier: 35 },
      { Stat: 5, Tags: [], ApplyToImplicit: false, ApplyToExplicit: true, Multiplier: 1 },
      { Stat: 6, Tags: [], ApplyToImplicit: false, ApplyToExplicit: true, Multiplier: 2 },
      { Stat: 1, Tags: [5], ApplyToImplicit: false, ApplyToExplicit: false, Multiplier: 35 },
    ];
    const mods = await buildMods({ ...source, table: (name) => (name === 'ModEffectStats' ? Promise.resolve(effects) : source.table(name)) });

    expect(mods.CondMod!.rolls[0]!.raises).toEqual({ tags: ['attribute'], implicits: true, explicits: true });
    expect(mods.NegMod!.rolls[0]!.raises).toEqual({ tags: [], implicits: false, explicits: true, generationType: 'Prefix' });
    expect(mods.CapMod!.rolls[0]!.raises).toEqual({ tags: [], implicits: false, explicits: true, generationType: 'Suffix' });
    // A stat of the table that raises neither kind, and one that is not in it.
    expect(mods.PhysPct!.rolls[0]).not.toHaveProperty('raises');
    expect(mods.StrengthTier1!.rolls[0]).not.toHaveProperty('raises');
  });

  it('throws for a kind of mods to raise it does not know, and for tables decoded before the column was read', async () => {
    const source = fakeSource();
    const withEffect = (row: TableRow): GgpkSource => ({ ...source, table: (name) => (name === 'ModEffectStats' ? Promise.resolve([{ Stat: 4, Tags: [], ApplyToImplicit: false, ApplyToExplicit: true, ...row }]) : source.table(name)) });

    await expect(buildMods(withEffect({ Multiplier: 3 }))).rejects.toThrow('ModEffectStats has a Multiplier of 3, which is not known');
    await expect(buildMods(withEffect({}))).rejects.toThrow('ModEffectStats has no Multiplier column: decode the tables again');
  });

  it("says which passives in a jewel's radius a mod gives its stats to, and throws for tables decoded before the column was read", async () => {
    const source = fakeSource();
    const mods = await buildMods(source);
    const old = { ...source, table: (name: string) => (name === 'Mods' ? Promise.resolve([{ Id: 'Old', SpawnLevel_Override: 0 }]) : source.table(name)) };

    expect([mods.StrengthTier2, mods.PhysPct].map((mod) => mod!.radiusPassives)).toEqual(['small', 'notable']);
    expect(mods.StrengthTier1).not.toHaveProperty('radiusPassives');
    expect(mods.AddedFire).not.toHaveProperty('radiusPassives');
    await expect(buildMods(old)).rejects.toThrow('Mods has no RadiusJewelType column: decode the tables again');
  });

  it("names the ordinary modifier one of Fists of Stone takes the place of, by its id", async () => {
    const source = fakeSource();
    const ids = ['Life1', 'Evasion7_', 'HandWrapsLife1', 'HandWrapsEvasion7', 'HandWrapsImplicit'];
    const mods = await buildMods({
      ...source,
      table: (name) => (name === 'Mods' ? Promise.resolve([...ids.map((Id) => ({ Id, SpawnLevel_Override: 0, RadiusJewelType: 3 })), {}]) : source.table(name)),
    });

    expect(ids.map((id) => mods[id]!.transformedFrom)).toEqual([undefined, undefined, 'Life1', 'Evasion7_', null]);
    expect(mods.Life1).not.toHaveProperty('transformedFrom');
  });

  it('marks the rolls no line of the description file writes', async () => {
    const source = fakeSource();
    const hidden = {
      ...source,
      table: (name: string) =>
        name === 'Stats' ? Promise.resolve([{ Id: 'add_str', IsScalable: true }, { Id: 'base_radius' }])
          : name === 'Mods' ? Promise.resolve([{ Id: 'Radius', SpawnLevel_Override: 0, RadiusJewelType: 3, Stat1: 0, Stat1Value: [5, 8], Stat2: 1, Stat2Value: [1000, 1000] }])
            : source.table(name),
    };

    expect((await buildMods(hidden)).Radius!.rolls.map((roll) => roll.described)).toEqual([undefined, false]);
  });

  it("marks the rolls whose value is a passive's skill id", async () => {
    const source = fakeSource();
    const around = `${CSD}description\n\t1 around_hash\n\t1\n\t\t# "Around {0}" passive_hash 1\n`;
    const naming = {
      ...source,
      file: () => Promise.resolve(new Uint8Array(Buffer.from(around, 'utf16le'))),
      table: (name: string) =>
        name === 'Stats' ? Promise.resolve([{ Id: 'add_str', IsScalable: true }, { Id: 'around_hash' }])
          : name === 'Mods' ? Promise.resolve([{ Id: 'Around', SpawnLevel_Override: 0, RadiusJewelType: 3, Stat1: 0, Stat1Value: [5, 8], Stat2: 1, Stat2Value: [0, 0] }])
            : source.table(name),
    };

    expect((await buildMods(naming)).Around!.rolls.map((roll) => roll.passive)).toEqual([undefined, true]);
  });

  it('marks the rolls whose value stands for another name, and a passive only as one', async () => {
    const source = fakeSource();
    const lines = `${CSD}description\n\t2 legacy around_hash\n\t1\n\t\t# # "Legacy of {0} around {1}" mages_legacy_index 1 passive_hash 2\n`;
    const naming = {
      ...source,
      file: () => Promise.resolve(new Uint8Array(Buffer.from(lines, 'utf16le'))),
      table: (name: string) =>
        name === 'Stats' ? Promise.resolve([{ Id: 'legacy', IsScalable: true }, { Id: 'around_hash' }, { Id: 'add_str' }])
          : name === 'Mods' ? Promise.resolve([{ Id: 'Legacy', SpawnLevel_Override: 0, RadiusJewelType: 3, Stat1: 0, Stat1Value: [1, 14], Stat2: 1, Stat2Value: [0, 0], Stat3: 2, Stat3Value: [5, 8] }])
            : source.table(name),
    };

    expect((await buildMods(naming)).Legacy!.rolls.map(({ named, passive }) => [named, passive])).toEqual([[true, undefined], [undefined, true], [undefined, undefined]]);
  });

  it('ranks tiers within a group by ascending level', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.StrengthTier1?.tier).toBe(1);
    expect(mods.StrengthTier2?.tier).toBe(2);
  });

  it('renders a two-stat added-damage line as two merged ranges', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.AddedFire).toMatchObject({
      name: null,
      generationType: 'Prefix',
      stats: ['Adds (1-2) to (4-5) Fire Damage'],
      rolls: [
        { stat: 'add_min', min: 1, max: 2, displayMin: 1, displayMax: 2 },
        { stat: 'add_max', min: 4, max: 5, displayMin: 4, displayMax: 5 },
      ],
    });
  });

  it('renders a fixed roll as a plain number and drops invalid or value-less stat slots', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.FixedStr?.stats).toEqual(['+10 to Strength']);
    expect(mods.FixedStr?.rolls).toEqual([{ stat: 'add_str', min: 10, max: 10, displayMin: 10, displayMax: 10 }]);
  });

  it('keeps the max line when a value-dependent variant breaks the range merge', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.CondMod).toMatchObject({ domain: 'Monster', generationType: 'Corrupted', stats: ['10% increased Foo'] });
  });

  it('orders a negated range low-to-high', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.NegMod?.stats).toEqual(['(-10--5)% reduced Bar']);
  });

  it('keeps the min line when the max value hides its own line', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.CapMod?.stats).toEqual(['5% Capped']);
  });

  it('keeps the line of a range that starts at 0', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.ZeroStartRes?.stats).toEqual(['+(0-10)% to Fire Resistance']);
  });

  it('renders both ends of a zero-start range with the line of its non-zero end', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.ZeroStartCharms?.stats).toEqual(['+(0-2) Charm Slots']);
  });

  it('shows no line for a roll fixed at 0', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.ZeroRes?.stats).toEqual(['+3 to Strength']);
  });

  it('breaks a same-level tier tie by id, so tiers stay stable', async () => {
    const mods = await buildMods(fakeSource());

    // CapMod and NegMod share a group at level 1; "CapMod" sorts before "NegMod".
    expect(mods.CapMod?.tier).toBe(1);
    expect(mods.NegMod?.tier).toBe(2);
  });

  it('drops invalid spawn-tag indices while keeping order', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.PhysPct?.stats).toEqual(['(170-179)% increased Physical Damage']);
    expect(mods.PhysPct?.statsMarkup).toEqual(['(170-179)% increased [Physical] Damage']);
    expect(mods.PhysPct?.spawnWeights).toEqual([{ tag: 'weapon', weight: 1 }, { tag: 'default', weight: 0 }]);
  });

  it('drops invalid family indices', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.StrengthTier1?.families).toEqual(['Strength']);
  });

  it('leaves a group-less, stat-less mod empty and maps a null domain to Unknown', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.Blank).toEqual({
      name: 'Blank',
      domain: 'Unknown',
      domainId: null,
      generationType: 'Prefix',
      group: null,
      tier: null,
      level: 1,
      spawnLevel: 1,
      stats: [],
      statsMarkup: [],
      rolls: [],
      families: [],
      spawnWeights: [],
      tags: [],
      tagIds: [],
      desecrated: false,
    });
  });

  it('falls back on enum holes, a name-less group, a missing level and a value-less spawn tag', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.NoName).toEqual({
      name: null,
      domain: '6',
      domainId: 6,
      generationType: '12',
      group: null,
      tier: null,
      level: 0,
      spawnLevel: 0,
      stats: [],
      statsMarkup: [],
      rolls: [],
      families: [],
      spawnWeights: [{ tag: 'ring', weight: 1 }, { tag: 'default', weight: 0 }],
      tags: [],
      tagIds: [],
      desecrated: false,
    });
  });

  it('tiers a grouped mod that has no domain or generation type, reading both enums as Unknown', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.NullDG).toMatchObject({ domain: 'Unknown', generationType: 'Unknown', group: 'Strength', tier: 1 });
  });

  it('skips an empty id and never lets a duplicate id overwrite the first row', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods['']).toBeUndefined();
    expect(mods.StrengthTier1?.name).toBe('of the Brute'); // not the later "Impostor" row
  });

  it('gives each roll its ends as the line shows them, low to high, null where no line shows one', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.StrengthTier1?.rolls).toEqual([{ stat: 'add_str', min: 5, max: 8, displayMin: 5, displayMax: 8 }]);
    // "(-10--5)% reduced Bar": the negated ends, low to high as the line writes them.
    expect(mods.NegMod?.rolls).toEqual([{ stat: 'neg_stat', min: 5, max: 10, displayMin: -10, displayMax: -5, unit: { divisor: -1 } }]);
    // A zero end shows on the other end's line.
    expect(mods.ZeroStartCharms?.rolls).toEqual([{ stat: 'charm_slots', min: 0, max: 2, displayMin: 0, displayMax: 2 }]);
    // The high end's line is empty: no number there.
    expect(mods.CapMod?.rolls).toEqual([{ stat: 'cap', min: 5, max: 100, displayMin: 5, displayMax: null }]);
    expect(mods.ZeroRes?.rolls[0]).toEqual({ stat: 'fire_res', min: 0, max: 0, displayMin: null, displayMax: null });
    // "reduced" at the low end, "increased" at the high: both read through the line the text keeps, "10% increased Foo".
    expect(mods.CondMod?.rolls).toEqual([{ stat: 'cond', min: -5, max: 10, displayMin: -5, displayMax: 10 }]);
  });

  it('marks the mods of domain 28 desecrated', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.Desecrated).toMatchObject({ domain: 'Unveiled', desecrated: true });
    expect(Object.entries(mods).filter(([, mod]) => mod.desecrated).map(([id]) => id)).toEqual(['Desecrated']);
  });

  it('marks the mods of domain 30 bloodforged, and no other', async () => {
    const source = fakeSource();
    const blood = { Id: 'ConquerorsBoots', Domain: 30, GenerationType: 2, Level: 65, Stat1: 0, Stat1Value: [1, 1] };
    const mods = await buildMods({ ...source, table: async (name: string) => (name === 'Mods' ? [...(await source.table(name)), blood] : source.table(name)) });

    expect(Object.entries(mods).filter(([, mod]) => mod.bloodforged === true).map(([id]) => id)).toEqual(['ConquerorsBoots']);
    expect(mods.Desecrated).not.toHaveProperty('bloodforged');
  });

  it('gives a mod of the Liquid Emotions the jewels it goes on, each once, a radius one as Time-Lost', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.CondMod?.liquidEmotionBases).toEqual(['Metadata/Items/Jewels/JewelStr', 'Metadata/Items/Jewels/JewelRadiusDiamond']);
    expect(mods.NegMod?.liquidEmotionBases).toEqual(['Metadata/Items/Jewels/JewelDex']);
    expect(mods.AddedFire).not.toHaveProperty('liquidEmotionBases');
  });

  it("gives an essence-granted mod the item classes of its essences' categories, each once", async () => {
    const mods = await buildMods(fakeSource());

    // Mods row 3 is AddedFire: the mod of both essences and an outcome of the second.
    expect(mods.AddedFire?.essenceItemClasses).toEqual(['Ring', 'Amulet', 'Wand']);
    // Row 1 is StrengthTier2, an outcome of the first; row 4 FixedStr, only the mod its tooltip shows.
    expect(mods.StrengthTier2?.essenceItemClasses).toEqual(['Ring', 'Amulet']);
    expect(mods.FixedStr).not.toHaveProperty('essenceItemClasses');
    // Row 14 is NullDG, named by a row without a category: the essence gives it, on no class the data names.
    expect(mods.NullDG?.essenceItemClasses).toEqual([]);
    expect(mods.StrengthTier1).not.toHaveProperty('essenceItemClasses');
  });

  it('gives a mod the skills it grants, as an item names them, in the table order', async () => {
    const mods = await buildMods(fakeSource());

    expect(mods.Desecrated?.grantedSkills).toEqual([
      { gem: 'Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: 'Art/2DArt/SkillIcons/HeraldOfAshSkill.dds', maxLevel: 2 },
      { gem: 'Metadata/Items/Gems/SkillGemCastOnBlock', name: 'Cast on Block', icon: 'Art/2DArt/SkillIcons/Missing.dds', maxLevel: 2 },
    ]);
    // Row 13 (NoName) is named only by rows that grant nothing to show.
    expect(Object.entries(mods).filter(([, mod]) => mod.grantedSkills !== undefined).map(([id]) => id)).toEqual(['Desecrated']);
  });

  it('throws when the stat-description file is absent', async () => {
    await expect(buildMods(fakeSource(null))).rejects.toThrow('stat descriptions not found');
  });
});

describe('buildModDescriptions', () => {
  it('keeps the blocks of the stats the mods roll, so a mod renders at the values it rolled', async () => {
    const source = fakeSource();
    const descriptions = await buildModDescriptions(source, await buildMods(source));

    // Every stat the mods roll, and no other: the fixture's file describes nothing else.
    expect(Object.keys(descriptions.stats).sort()).toEqual(
      ['add_max', 'add_min', 'add_str', 'cap', 'charm_slots', 'cond', 'fire_res', 'neg_stat', 'phys_pct'],
    );
    expect(renderBlock(statIndexOf(descriptions), ['add_min', 'add_max', 'phys_pct'], [2, 5, 172], { markup: true }).lines).toEqual([
      'Adds 2 to 5 Fire Damage',
      '172% increased [Physical] Damage',
    ]);
  });

  it('has the names of the values the lines look up, by their lookup', async () => {
    const tables: Record<string, TableRow[]> = {
      UniqueMagesLegacy: [{ DisplayText: '[LegacyOfAmethyst|Amethyst]' }, { DisplayText: '[LegacyOfBasalt|Basalt]' }],
      PassiveKeystoneList: [{ DisplayText: "[GiantsBlood|Giant's Blood]" }],
      AffinityTiers: [{ Id: 'Lesser' }, { Id: 'Medium' }],
      Affinities: [{ AffinityTier: 0, Key: 1, Id: 'Lesser Molten Affinity' }, { AffinityTier: 1, Key: 1, Id: 'Moderate Molten Affinity' }],
      SkillGemsForUniqueStat: [{ Index: 4, SkillGems: [1] }],
      SkillGems: [{ BaseItemType: 0 }, { BaseItemType: 1 }],
      BaseItemTypes: [{ Name: 'Ice Nova' }, { Name: 'Spectre: {0}' }],
    };

    expect(await buildValueNames({ table: (name) => Promise.resolve(tables[name]!), file: () => Promise.resolve(null) })).toEqual({
      mages_legacy_index: { 1: '[LegacyOfAmethyst|Amethyst]', 2: '[LegacyOfBasalt|Basalt]' },
      passive_keystone_index: { 1: "[GiantsBlood|Giant's Blood]" },
      lesser_affinity: { 1: 'Lesser Molten Affinity' },
      medium_affinity: { 1: 'Moderate Molten Affinity' },
      specific_skill: { 4: 'Spectre' },
    });
  });

  it('reads the description file again after a failed read', async () => {
    let csd: string | null = null;
    const source: GgpkSource = {
      table: (name: string) => Promise.resolve(TABLES[name] ?? []),
      file: () => Promise.resolve(csd === null ? null : new Uint8Array(Buffer.from(csd, 'utf16le'))),
    };

    await expect(buildMods(source)).rejects.toThrow('stat descriptions not found');
    csd = CSD;
    await expect(buildMods(source)).resolves.toHaveProperty('StrengthTier1');
  });
});

describe('extractMods', () => {
  it('returns the mod data, the description blocks and the tier ladders in a bundle', async () => {
    const { data, descriptions, ladders } = await extractMods(fakeSource());

    expect(Object.keys(data)).toContain('StrengthTier1');
    expect(descriptions.stats).toHaveProperty('add_str');
    expect(ladders).toEqual(modLadders(data));
  });

  it('has no icons from a source that decodes no images', async () => {
    expect(await extractMods(fakeSource())).not.toHaveProperty('icons');
  });

  it("decodes the icons of the mods' granted skills from a source that decodes images", async () => {
    const asked: string[] = [];
    const source = {
      ...fakeSource(),
      dds: (path: string) => {
        asked.push(path);

        return Promise.resolve(path.endsWith('Missing.dds') ? null : { width: 1, height: 1, rgba: new Uint8Array([1, 2, 3, 4]) });
      },
    };
    const { icons } = await extractMods(source);

    expect(asked.sort()).toEqual(['Art/2DArt/SkillIcons/HeraldOfAshSkill.dds', 'Art/2DArt/SkillIcons/Missing.dds']);
    expect(Object.keys(icons!.icons)).toEqual(['Art/2DArt/SkillIcons/HeraldOfAshSkill.png']);
    expect(icons!.report).toEqual({ packed: 1, missing: 1, missingRefs: ['Art/2DArt/SkillIcons/Missing.dds'] });
  });
});

describe('buildBones', () => {
  it('gives each bone its item classes, its levels and the tag it gives the item, a level of 0 as none', async () => {
    const bones = await buildBones(fakeSource());

    expect(bones).toEqual([
      { id: 'Metadata/Items/Currency/Gnawed', name: 'Gnawed Collarbone', itemClasses: ['Ring', 'Amulet'], maxItemLevel: 64, minModLevel: null, tag: null },
      { id: 'Metadata/Items/Currency/Altered', name: 'Altered Collarbone', itemClasses: ['Ring'], maxItemLevel: null, minModLevel: null, tag: 'ring' },
      { id: 'Metadata/Items/Currency/Ancient', name: 'Ancient Collarbone', itemClasses: [], maxItemLevel: null, minModLevel: 40, tag: null },
    ]);
    expect((await extractMods(fakeSource())).bones).toEqual(bones);
  });
});

describe('buildModIcons', () => {
  it('decodes only DDS icons', async () => {
    const asked: string[] = [];
    const data = {
      A: { grantedSkills: [{ gem: 'A', name: 'A', icon: 'Art/A.png', maxLevel: 1 }, { gem: 'B', name: 'B', icon: null, maxLevel: 1 }] },
      B: {},
    } as unknown as ModData;

    await buildModIcons({ dds: (path) => (asked.push(path), Promise.resolve(null)) }, data);
    expect(asked).toEqual([]);
  });
});
