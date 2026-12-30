/** Behavioural coverage for `buildTree` on a hand-built source: a tiny `.psg`, stat descriptions and tables, so the export rules run without a GGPK extract. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildTree, grantedStats } from '../../src/buildTree';

import { JEWEL_RADII_TABLES } from './jewelRadiiTables';
import { PsgWriter } from './psgWriter';

const LINE = 2147483647;

/**
 * Group 0: a jewel socket (10), a notable (11) linked to a node of a disabled ascendancy (12), and a Sinister socket (13).
 * Group 4 holds only a quest-reward boon (60), group 5 a variant node (70) whose picks (71, 72) live off the graph,
 * group 6 an unnamed mastery (80) and an unnamed plain node (81).
 */
function graph(): Uint8Array {
  const w = new PsgWriter();
  w.u8(3).u8(1).u8(2).u8(1).u8(12); // version, graphType, 2 orbit rings: 1 and 12 slots
  w.u32(0); // no roots
  w.u32(7); // seven groups

  w.f32(0).f32(0).u32(0).u32(0).u8(0).u32(3);
  w.u32(10).u32(0).u32(0).u32(1).u32(11).i32(LINE);
  w.u32(11).u32(1).u32(0).u32(1).u32(12).i32(LINE);
  w.u32(13).u32(1).u32(6).u32(0);

  w.f32(500).f32(0).u32(0).u32(0).u8(0).u32(1);
  w.u32(20).u32(0).u32(0).u32(0);

  w.f32(1000).f32(0).u32(0).u32(0).u8(0).u32(3);
  w.u32(30).u32(0).u32(0).u32(1).u32(31).i32(LINE);
  w.u32(31).u32(1).u32(0).u32(1).u32(32).i32(LINE);
  w.u32(32).u32(1).u32(3).u32(0);

  w.f32(1500).f32(0).u32(0).u32(0).u8(0).u32(1);
  w.u32(50).u32(0).u32(0).u32(0);

  w.f32(2000).f32(0).u32(0).u32(0).u8(0).u32(1);
  w.u32(60).u32(0).u32(0).u32(0);

  w.f32(2500).f32(0).u32(0).u32(0).u8(0).u32(1);
  w.u32(70).u32(0).u32(0).u32(0);

  w.f32(3000).f32(0).u32(0).u32(0).u8(0).u32(2);
  w.u32(80).u32(0).u32(0).u32(0);
  w.u32(81).u32(1).u32(0).u32(0);

  return w.build();
}

const BASE_CSD = [
  'description',
  '\t1 armour_+%',
  '\t1',
  '\t\t# "{0}% increased Armour"',
  'description',
  '\t1 life_regeneration_rate_per_minute_%',
  '\t1',
  '\t\t# "Regenerate {0}% of maximum Life per second" per_minute_to_per_second 1',
  'description',
  '\t1 maximum_stacks',
  '\t1',
  '\t\t# "Up to {0} stacks"',
].join('\n');

const PASSIVE_CSD = ['include "Metadata/StatDescriptions/stat_descriptions.csd"', 'description', '\t1 armour_+%', '\t1', '\t\t# "{0}% more Armour"'].join('\n');

const PASSIVES: TableRow[] = [
  { Id: 'jewel1', PassiveSkillGraphId: 10, Name: '[Jewel] Socket', IsJewelSocket: true, WeaponPointsGranted: 0 },
  // Stats listed armour first; its superseding passive description sits after the
  // base regeneration one, so the lines come out regeneration first.
  {
    Id: 'heart', PassiveSkillGraphId: 11, Name: 'Heart Tissue', IsNotable: true, MasteryGroup: 0,
    Stats: [0, 1], Stat1Value: 12, Stat2Value: 30,
  },
  { Id: 'unused', PassiveSkillGraphId: 12, Name: 'Unused Notable', Ascendancy: 2 },
  { Id: 'voices_jewel_slot1', PassiveSkillGraphId: 13, Name: '[SinisterJewelSockets|Sinister] [Jewel] Socket', IsJewelSocket: true, IsAnointmentOnly: true },
  { Id: 'unused2', PassiveSkillGraphId: 20, Name: '[DNT-UNUSED] Duelist1Notable1', Ascendancy: 2 },
  { Id: 'lich_start', PassiveSkillGraphId: 30, Name: 'Necromancer', Ascendancy: 0, IsAscendancyStartingNode: true },
  {
    Id: 'phylactery', PassiveSkillGraphId: 31, Name: 'Crystalline Phylactery', Ascendancy: 0, IsNotable: true,
    IsJewelSocket: true, FlavourText: 'First line\r\nSecond line',
  },
  // A sixth stat slot carries the only non-zero value.
  {
    Id: 'lich_small', PassiveSkillGraphId: 32, Name: 'Life', Ascendancy: 0,
    Stats: [0, 0, 0, 0, 0, 2], Stat6Value: 30,
  },
  { Id: 'abyssal_small', PassiveSkillGraphId: 33, Name: '[Abyss|Abyssal] Life', Stats: [0], Stat1Value: 5 },
  // A node GGG took off the tree but still lists a class override for.
  { Id: 'removed', PassiveSkillGraphId: 40, Name: 'Removed' },
  { Id: 'removed_witch', PassiveSkillGraphId: 41, Name: 'Removed for Witch' },
  // Every optional flag set, revealed by the Lich once the first jewel socket is allocated.
  {
    Id: 'flagged', PassiveSkillGraphId: 50, Name: 'Flagged', Icon_DDSFile: 'Art/Flagged.dds', IsKeystone: true, IsAttribute: true,
    IsMultipleChoice: true, IsMultipleChoiceOption: true, IsFree: true, HideConnection: true,
    Characters: [0], UnlockedBy: [0], VisibleForAscendancy: 0, VariantType: 1,
  },
  // A quest reward the .psg places but GGG never draws: free, with no icon.
  { Id: 'QuestFlagRewardPassiveBoon', PassiveSkillGraphId: 60, Name: "Medved's Boon", IsFree: true, Stats: [0], Stat1Value: 5 },
  // A 1.0 variant node and its two picks, which the .psg does not place.
  { Id: 'seeker', PassiveSkillGraphId: 70, Name: 'Path Seeker', Icon_DDSFile: 'Art/Seeker.dds', Ascendancy: 0, IsNotable: true, VariantType: 0 },
  { Id: 'seeker_1', PassiveSkillGraphId: 71, Name: 'Path of the Sorceress', Icon_DDSFile: 'Art/Sorc.dds', Ascendancy: 0, IsNotable: true, Stats: [0], Stat1Value: 4 },
  {
    Id: 'seeker_2', PassiveSkillGraphId: 72, Name: 'Path of the Warrior', Icon_DDSFile: 'Art/War.dds', Ascendancy: 0, IsNotable: true,
    SkillPointsGranted: 4, FlavourText: 'Walk\r\nfar',
  },
  // 1.0's unnamed bleeding mastery is kept; an unnamed plain node is not.
  { Id: 'mastery_bleeding81', PassiveSkillGraphId: 80, Name: '', Icon_DDSFile: 'Art/BloodMastery.dds', MasteryGroup: 0 },
  { Id: 'unnamed', PassiveSkillGraphId: 81, Name: '', Stats: [0], Stat1Value: 1 },
  // An unreleased pick under the seeker's variant type.
  { Id: 'seeker_dnt', PassiveSkillGraphId: 73, Name: '[DNT] Path of Nothing', Icon_DDSFile: 'Art/Dnt.dds', Ascendancy: 0 },
  // The options a passive adds to the attribute nodes.
  { Id: 'pathfinder_alternate_generic_attribute_defences', PassiveSkillGraphId: 91, Name: 'Defences', Icon_DDSFile: 'Art/Extra.dds', Stats: [0], Stat1Value: 5 },
  { Id: 'pathfinder_alternate_generic_attribute_cost', PassiveSkillGraphId: 90, Name: 'Cost', Icon_DDSFile: 'Art/Extra.dds' },
  // The three picks of an attribute node, off the graph.
  { Id: 'generic_attribute_strength', PassiveSkillGraphId: 26297, Name: 'Strength', Stats: [0], Stat1Value: 5 },
  { Id: 'generic_attribute_dexterity', PassiveSkillGraphId: 14927, Name: 'Dexterity' },
  { Id: 'generic_attribute_intelligence_', PassiveSkillGraphId: 57022, Name: 'Intelligence' },
];

const TABLES: Record<string, TableRow[]> = {
  ...JEWEL_RADII_TABLES,
  PassiveSkills: PASSIVES,
  Stats: [{ Id: 'armour_+%' }, { Id: 'life_regeneration_rate_per_minute_%' }, { Id: 'maximum_stacks' }, { Id: 'local_jewel_effect_base_radius' }],
  PassiveSkillMasteryGroups: [{ Art: 0 }],
  PassiveSkillTreeMasteryArt: [{ ActiveEffectImage: 'Art/MasteryPattern' }],
  Characters: [{ Name: 'Witch', IntegerId: 1, BaseStrength: 7, BaseDexterity: 7, BaseIntelligence: 15 }],
  Ascendancy: [
    { Id: 'Witch3', Name: 'Lich', Character: 0 },
    { Id: 'Witch3b', Name: 'Abyssal Lich', Character: 0, BaseAscendancy: 0 },
    { Id: 'Duelist1', Name: 'Unreleased', Character: 0, Disabled: true },
  ],
  PassiveJewelSlots: [],
  ClassPassiveSkillOverrides: [{ CharacterToOverrideFor: 0, SkillToOverride: 9, Override: 10 }],
  AscendancyPassiveSkillOverrides: [{ AscendancyToOverrideFor: 1, SkillToOverride: 7, Override: 8 }],
  QuestStaticRewards: [],
  ExperienceLevels: [{ Level: 100 }],
  QuestFlags: [],
  SkillGems: [],
  BaseItemTypes: [],
  BlightCraftingResults: [{ PassiveSkill: 1 }],
  BlightCraftingRecipes: [{ BlightCraftingResult: 0, BlightCraftingItems: [0, 1, 0] }],
  BlightCraftingItems: [{ NameShort: 'Fear' }, { NameShort: 'Guilt' }],
  // Type 0 is the seeker's; type 1 the generic attribute type, which a node with IsAttribute ignores.
  PassiveSkillVariants: [{ Type: 0, Variant: 14 }, { Type: 0, Variant: 15 }, { Type: 1, Variant: 14 }, { Type: 0, Variant: 18 }, { Type: 2, Variant: 19 }, { Type: 2, Variant: 20 }],
};

const FILES: Record<string, Uint8Array> = {
  'metadata/passiveskillgraph.psg': graph(),
  'data/statdescriptions/stat_descriptions.csd': new Uint8Array(Buffer.from(BASE_CSD, 'utf16le')),
  'data/statdescriptions/passive_skill_stat_descriptions.csd': new Uint8Array(Buffer.from(PASSIVE_CSD, 'utf16le')),
};

const source: GgpkSource = {
  table: (name: string) => Promise.resolve(TABLES[name] ?? []),
  file: (path: string) => Promise.resolve(FILES[path] ?? null),
};

describe('buildTree', async () => {
  const tree = await buildTree(source);

  it('leaves out the nodes, edges and groups of a disabled ascendancy', () => {
    expect(tree.nodes[12]).toBeUndefined();
    expect(tree.nodes[20]).toBeUndefined();
    expect(tree.nodes[11]!.out).toEqual([10]);
    expect(tree.groups[1]).toBeUndefined();
    expect(tree.groups[0]!.nodes).toEqual([10, 11, 13]);
  });

  it('exports a variant node with its picks in game order, and each pick as a skill override', () => {
    expect(tree.nodes[70]).toMatchObject({
      isMultipleChoiceVariant: true,
      variantEffects: [{ effect: 71, stats: ['4% more Armour'] }, { effect: 72, stats: ['Grants 4 Passive Skill Points'] }],
    });
    expect(tree.skillOverrides[72]).toEqual({
      id: 'seeker_2', skill: 72, name: 'Path of the Warrior', icon: 'Art/War.dds', isNotable: true, ascendancyId: 'Witch3',
      stats: ['Grants 4 Passive Skill Points'], flavourText: 'Walk\nfar',
    });
    expect(tree.nodes[71]).toBeUndefined();
  });

  it('exports the options a passive adds to the attribute nodes in game order, with that passive', async () => {
    const wisdom = await buildTree({
      ...source,
      table: (name) =>
        Promise.resolve(
          name === 'Stats'
            ? [...TABLES['Stats']!, { Id: 'display_travellers_wisdom_extra_attribute_options' }]
            : name === 'PassiveSkills'
              ? PASSIVES.map((row) => (row['Id'] === 'phylactery' ? { ...row, Stats: [4], Stat1Value: 1 } : row))
              : TABLES[name] ?? [],
        ),
    });

    expect(wisdom.extraAttributeOptions).toEqual([{ effect: 91, unlockNodes: [31] }, { effect: 90, unlockNodes: [31] }]);
    expect(wisdom.skillOverrides[91]).toEqual({
      id: 'pathfinder_alternate_generic_attribute_defences', skill: 91, name: 'Defences', icon: 'Art/Extra.dds', stats: ['5% more Armour'], statIds: ['armour_+%'], statValues: [5],
    });
  });

  it('exports no such option when no passive on the tree adds them', () => {
    expect(tree.extraAttributeOptions).toEqual([]);
    expect(tree.skillOverrides[91]).toBeUndefined();
  });

  it('leaves an unreleased pick out of a variant node', () => {
    expect(tree.nodes[70]!.variantEffects!.map((variant) => variant.effect)).toEqual([71, 72]);
    expect(tree.skillOverrides[73]).toBeUndefined();
  });

  it('keeps an unnamed mastery, with its pattern, but no other unnamed node', () => {
    expect(tree.nodes[80]).toMatchObject({ name: '', isMastery: true, activeEffectImage: 'Art/MasteryPattern' });
    expect(tree.nodes[81]).toBeUndefined();
  });

  it('keeps a generic attribute node out of the variants even with a VariantType', () => {
    expect(tree.nodes[50]!.isMultipleChoiceVariant).toBeUndefined();
  });

  it('leaves out a free quest-reward node that has no icon', () => {
    expect(tree.nodes[60]).toBeUndefined();
    expect(tree.groups[4]).toBeUndefined();
  });

  it('gives a name as the player reads it, its keyword links apart, and names an ascendancy start after its ascendancy', () => {
    expect(tree.nodes[10]).toMatchObject({ name: 'Jewel Socket', nameMarkup: '[Jewel] Socket' });
    expect(tree.nodes[13]).toMatchObject({ name: 'Sinister Jewel Socket', nameMarkup: '[SinisterJewelSockets|Sinister] [Jewel] Socket' });
    expect(tree.nodes[11]).not.toHaveProperty('nameMarkup');
    expect(tree.nodes[30]!.name).toBe('Lich');
  });

  it('flags plain, Sinister and contained jewel sockets the way PoB does', () => {
    expect(tree.nodes[10]).toMatchObject({ isJewelSocket: true, stringId: 'jewel1' });
    expect(tree.nodes[13]).toMatchObject({
      isJewelSocket: true, sinister: true, noRadius: true, aliasPassiveSocket: 'voices_jewel_slot1',
    });
    expect(tree.nodes[31]!.isJewelSocket).toBeUndefined();
    expect(tree.nodes[31]).toMatchObject({ isNotable: true, containJewelSocket: true });
  });

  it('lists stat lines in description-file order, with a passive description superseding the base one', () => {
    expect(tree.nodes[11]!.stats).toEqual(['Regenerate 0.5% of maximum Life per second', '12% more Armour']);
  });

  it('reads stat values past the fifth slot', () => {
    expect(tree.nodes[32]!.stats).toEqual(['Up to 30 stacks']);
  });

  it('carries the anointment recipe and the mastery effect of a cluster notable', () => {
    expect(tree.nodes[11]).toMatchObject({ recipe: ['Fear', 'Guilt', 'Fear'], activeEffectImage: 'Art/MasteryPattern' });
  });

  it('drops the carriage returns of a flavour text', () => {
    expect(tree.nodes[31]!.flavourText).toBe('First line\nSecond line');
  });

  it('links a replacing ascendancy to the one it replaces, with its node overrides', () => {
    expect(tree.classes[0]!.ascendancies).toEqual([
      expect.objectContaining({ id: 'Witch3', name: 'Lich' }),
      expect.objectContaining({ id: 'Witch3b', name: 'Abyssal Lich', replaces: 'Witch3', overridePairs: { 32: 33 } }),
    ]);
    expect(tree.nodes[33]).toEqual({ skill: 33, name: 'Abyssal Life', nameMarkup: '[Abyss|Abyssal] Life', icon: '', stats: ['5% more Armour'], statIds: ['armour_+%'], statValues: [5] });
  });
});

describe('buildTree node flags', async () => {
  const tree = await buildTree(source);

  it('exports each optional flag a node sets', () => {
    expect(tree.nodes[50]).toMatchObject({
      isKeystone: true,
      isGenericAttribute: true,
      isMultipleChoice: true,
      isMultipleChoiceOption: true,
      isFreeAllocate: true,
      hideConnection: true,
      applyToArmour: true,
      classStartIndex: [0],
      unlockConstraint: { ascendancy: 'Lich', nodes: [10] },
    });
  });
});

describe('buildTree jewel circles', async () => {
  const tree = await buildTree(source);

  it('carries the sizes and art of the jewels\' circles', () => {
    expect(tree.jewelRadii).toMatchObject({ sizes: [{ id: 'Small', radius: 840 }], bases: {}, art: { Default: { circles: ['Art/C', 'Art/C'] } } });
  });
});

describe('buildTree overrides', async () => {
  const tree = await buildTree(source);

  it('drops an override whose base node is no longer on the tree', () => {
    expect(tree.classes[0]!.overridePairs).toEqual({});
    expect(tree.nodes[41]).toBeUndefined();
  });
});

describe('grantedStats', () => {
  it('describes passive points turned into weapon-set points', () => {
    expect(grantedStats({ WeaponPointsGranted: 100 }, [], [])).toEqual([
      '100 Passive Skill Points become Weapon Set Skill Points',
    ]);
  });
});
