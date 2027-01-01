/** `buildTree` rules the first synthetic suite leaves out: arc edges, mastery activators, class and ascendancy overrides, point totals, and the failures on a missing input. */

import type { GgpkSource, TableRow } from '@poe2-toolkit/ggpk';
import { describe, expect, it } from 'vitest';

import { buildTree, grantedSkillOf, grantedStats } from '../../src/buildTree';
import { arcCentre, orbitPosition } from '../../src/graph';
import type { Psg } from '../../src/psg';

import { JEWEL_RADII_TABLES } from './jewelRadiiTables';
import { PsgWriter } from './psgWriter';

const LINE = 2147483647;

/**
 * Group 0 (0,0): the Witch start (1), two nodes on ring 1 (2, 3). Group 1 (300,400): the Mercenary start (4) and a mastery
 * only pointing out (6). Group 2 (700,0): a node on an orbit the ring table lacks (7), a variant node (9), a node revealed
 * by an unlock (10), a Sinister socket without an id (11), a variant node whose type has no picks (12), override bases and
 * a target (13, 14, 15) and a jewel socket (16). Group 3 (900,0): a mastery pointed into from both ring nodes (5). Groups 4
 * and 5: the quest rewards (40, 42), the first beyond every node.
 */
function graph(): Uint8Array {
  const w = new PsgWriter();
  w.u8(3).u8(1).u8(2).u8(1).u8(12); // version, graphType, rings of 1 and 12 slots
  w.u32(1).u32(1).u32(7); // one root: id 1, curvature 7
  w.u32(6);

  w.f32(0).f32(0).u32(0).u32(0).u8(0).u32(3);
  w.u32(1).u32(0).u32(0).u32(2).u32(2).i32(-3).u32(3).i32(11);
  w.u32(2).u32(1).u32(0).u32(2).u32(3).i32(0).u32(5).i32(LINE);
  w.u32(3).u32(1).u32(6).u32(2).u32(5).i32(LINE).u32(4).i32(0);

  w.f32(300).f32(400).u32(0).u32(0).u8(0).u32(2);
  w.u32(4).u32(0).u32(0).u32(0);
  w.u32(6).u32(1).u32(0).u32(1).u32(3).i32(LINE);

  w.f32(700).f32(0).u32(0).u32(0).u8(0).u32(9);
  w.u32(7).u32(12).u32(0).u32(0);
  w.u32(9).u32(0).u32(0).u32(0);
  w.u32(10).u32(0).u32(0).u32(0);
  w.u32(11).u32(0).u32(0).u32(0);
  w.u32(12).u32(0).u32(0).u32(0);
  w.u32(13).u32(0).u32(0).u32(0);
  w.u32(14).u32(0).u32(0).u32(0);
  w.u32(15).u32(0).u32(0).u32(0);
  w.u32(16).u32(0).u32(0).u32(0);

  w.f32(900).f32(0).u32(0).u32(0).u8(0).u32(1);
  w.u32(5).u32(0).u32(0).u32(0);

  w.f32(1607.2654).f32(-149.625).u32(0).u32(0).u8(0).u32(1);
  w.u32(40).u32(0).u32(0).u32(0);
  w.f32(-10).f32(20).u32(0).u32(0).u8(0).u32(1);
  w.u32(42).u32(0).u32(0).u32(0);

  return w.build();
}

const BASE_CSD = ['description', '\t1 armour_+%', '\t1', '\t\t# "{0}% increased Armour"'].join('\n');
const PASSIVE_CSD = ['include "Metadata/StatDescriptions/stat_descriptions.csd"'].join('\n');

const PASSIVES: TableRow[] = [
  { Id: 'witch_start', PassiveSkillGraphId: 1, Name: 'Witch Start', Icon_DDSFile: 'Art/Start.dds', Characters: [0] },
  // The second stat has no row in Stats, so only the first one is named.
  { Id: 'two', PassiveSkillGraphId: 2, Name: 'Two', Stats: [0, 1], Stat1Value: 3 },
  { Id: 'three', PassiveSkillGraphId: 3, Name: 'Three', Stats: [1] },
  // The Mercenary start also lists a class the tree does not keep.
  { Id: 'merc_start', PassiveSkillGraphId: 4, Name: 'Merc Start', Characters: [1, 3] },
  { Id: 'mastery_a', PassiveSkillGraphId: 5, MasteryGroup: 1 },
  { Id: 'mastery_b', PassiveSkillGraphId: 6, MasteryGroup: 2 },
  { Id: 'far_orbit', PassiveSkillGraphId: 7, Name: 'Far Orbit' },
  { Id: 'variant_node', PassiveSkillGraphId: 9, Name: 'Variant Node', VariantType: 0 },
  { Id: 'hidden', PassiveSkillGraphId: 10, Name: 'Hidden', UnlockedBy: [0, 16] },
  { PassiveSkillGraphId: 11, Name: 'Sinister', IsJewelSocket: true, IsAnointmentOnly: true },
  { Id: 'no_picks', PassiveSkillGraphId: 12, Name: 'No Picks', VariantType: 5 },
  { Id: 'base_one', PassiveSkillGraphId: 13, Name: 'Base One' },
  { Id: 'replacement_two', PassiveSkillGraphId: 14, Name: 'Replacement Two' },
  { Id: 'base_two', PassiveSkillGraphId: 15, Name: 'Base Two' },
  { Id: 'jewel', PassiveSkillGraphId: 16, Name: 'Jewel', IsJewelSocket: true },
  // Off the graph: an override target with no name but a recipe, and two picks of the variant node.
  { Id: 'replacement_one', PassiveSkillGraphId: 20 },
  { Id: 'no_graph_id', Name: 'Nowhere' },
  { PassiveSkillGraphId: 30, Name: 'Pick A' },
  // An unnamed mastery passes the node rules as a pick too.
  { PassiveSkillGraphId: 32, MasteryGroup: 0 },
  { Id: 'pick_b', PassiveSkillGraphId: 31, Name: 'Pick B', Icon_DDSFile: 'Art/PickB.dds', IsNotable: true, Ascendancy: 0 },
  // Quest rewards: one with a choice, its pick, and one without a name.
  { Id: 'reward', PassiveSkillGraphId: 40, Name: 'Venom Draught', IsFree: true },
  { Id: 'reward_pick', PassiveSkillGraphId: 41, Name: '[Venom] Draught of Stone', Stats: [0], Stat1Value: 25, IsFree: true },
  { PassiveSkillGraphId: 42, IsFree: true },
  // The three picks of an attribute node, off the graph.
  { Id: 'generic_attribute_strength', PassiveSkillGraphId: 26297, Name: 'Strength', Stats: [0], Stat1Value: 5 },
  { Id: 'generic_attribute_dexterity', PassiveSkillGraphId: 14927, Name: 'Dexterity' },
  { Id: 'generic_attribute_intelligence_', PassiveSkillGraphId: 57022, Name: 'Intelligence' },
];

const at = (id: string): number => PASSIVES.findIndex((row) => row.Id === id);
const atGraph = (graphId: number): number => PASSIVES.findIndex((row) => row.PassiveSkillGraphId === graphId);

const TABLES: Record<string, TableRow[]> = {
  ...JEWEL_RADII_TABLES,
  PassiveSkills: PASSIVES,
  Stats: [{ Id: 'armour_+%' }, {}, { Id: 'local_jewel_effect_base_radius' }],
  // Group 0 has no art, group 1 has art without an image, group 2 is missing.
  PassiveSkillMasteryGroups: [{}, { Art: null }, { Art: 0 }],
  PassiveSkillTreeMasteryArt: [{ ActiveEffectImage: '' }],
  Characters: [
    { Name: 'Witch', IntegerId: 1, BaseStrength: 7, BaseDexterity: 7, BaseIntelligence: 15 },
    { Name: 'Mercenary', IntegerId: 9, BaseStrength: 10, BaseDexterity: 10, BaseIntelligence: 5 },
    { Name: 'Ranger', IntegerId: 2, BaseStrength: 7, BaseDexterity: 15, BaseIntelligence: 7 },
    { Name: 'Marauder', IntegerId: 0, BaseStrength: 20, BaseDexterity: 5, BaseIntelligence: 5 },
  ],
  Ascendancy: [
    { Id: 'Witch1', Name: 'Lich', Character: 0 },
    { Id: 'Merc1', Name: 'Tactician', Character: 1 },
    { Id: 'Ranger1', Name: 'Deadeye', Character: 2 },
    { Id: 'Marauder1', Name: '[DNT-UNUSED] Berserker', Character: 3 },
  ],
  PassiveJewelSlots: [{ Slot: null }, { Slot: 9999 }, { Slot: at('jewel') }],
  ClassPassiveSkillOverrides: [
    { CharacterToOverrideFor: 0, SkillToOverride: at('base_one'), Override: at('replacement_one') },
    { CharacterToOverrideFor: 0, SkillToOverride: at('base_two'), Override: at('replacement_two') },
    { CharacterToOverrideFor: 1, SkillToOverride: 9999, Override: at('replacement_one') },
    { CharacterToOverrideFor: 1, SkillToOverride: at('base_one'), Override: 9999 },
  ],
  AscendancyPassiveSkillOverrides: [
    { AscendancyToOverrideFor: 0, SkillToOverride: at('base_one'), Override: at('replacement_one') },
    { AscendancyToOverrideFor: 0, SkillToOverride: at('base_two'), Override: at('replacement_two') },
    { AscendancyToOverrideFor: 1, SkillToOverride: 9999, Override: at('replacement_one') },
    { AscendancyToOverrideFor: 1, SkillToOverride: at('base_one'), Override: 9999 },
  ],
  AlternateTreeExtraPassiveOverridesFromJewelStats: [{ PassiveSkill: at('reward_pick') }, { PassiveSkill: atGraph(42) }],
  PassiveSkillQuestStaticRewards: [
    { PassiveSkill1: at('reward'), UnlockText: 'Unlocked in Act 3', Description: 'Find the source', Icon: 'Art/A3Potion', PassiveSkill2: null },
    { PassiveSkill1: at('reward_pick'), UnlockText: 'Unlocked in Act 3', Description: 'Find the source', Icon: 'Art/A3PotionRed', PassiveSkill2: at('reward') },
    { PassiveSkill1: atGraph(42), UnlockText: '', Description: '', Icon: 'Art/Unknown', PassiveSkill2: null },
  ],
  // Campaign grants count; logbook and fishing grants do not; a missing flag counts.
  QuestStaticRewards: [
    { QuestFlag: 0, WeaponPassives: 2 },
    { QuestFlag: 1, WeaponPassives: 3 },
    { QuestFlag: 2, WeaponPassives: 4 },
    { QuestFlag: null, WeaponPassives: 1 },
    { QuestFlag: 99, WeaponPassives: 5 },
    { QuestFlag: 0 },
  ],
  ExperienceLevels: [{ Level: 5 }, { Level: null }, {}],
  QuestFlags: [{ Id: 'act1_boss' }, { Id: 'LogbookRune' }, { Id: 'fishing_reward' }],
  SkillGems: [],
  BaseItemTypes: [],
  BlightCraftingResults: [{ PassiveSkill: at('replacement_one') }, { PassiveSkill: null }, { PassiveSkill: at('three') }],
  BlightCraftingRecipes: [
    { BlightCraftingResult: null },
    { BlightCraftingResult: 1 },
    { BlightCraftingResult: 9 },
    { BlightCraftingResult: 0, BlightCraftingItems: [0, 7, 1] },
    { BlightCraftingResult: 2 },
  ],
  BlightCraftingItems: [{ NameShort: 'Fear' }, {}],
  PassiveSkillVariants: [
    { Type: 0, Variant: at('pick_b') },
    { Type: 0, Variant: atGraph(30) },
    { Type: 0, Variant: null },
    { Type: null, Variant: atGraph(30) },
    { Type: 0, Variant: 9999 },
    { Type: 0, Variant: at('no_graph_id') },
    { Type: 0, Variant: atGraph(32) },
  ],
};

const FILES: Record<string, Uint8Array> = {
  'metadata/passiveskillgraph.psg': graph(),
  'data/statdescriptions/stat_descriptions.csd': new Uint8Array(Buffer.from(BASE_CSD, 'utf16le')),
  'data/statdescriptions/passive_skill_stat_descriptions.csd': new Uint8Array(Buffer.from(PASSIVE_CSD, 'utf16le')),
};

function sourceWith(files: Record<string, Uint8Array>): GgpkSource {
  return {
    table: (name: string) => Promise.resolve(TABLES[name] ?? []),
    file: (path: string) => Promise.resolve(files[path] ?? null),
  };
}

describe('buildTree rules', async () => {
  const tree = await buildTree(sourceWith(FILES));

  it('exports an arc between two nodes with the centre PoB would draw it on, and a ring arc on its group', () => {
    const centre = arcCentre({ x: 0, y: 0 }, { x: 0, y: -82 }, 334, -1)!;

    expect(tree.edges).toEqual([
      { from: 1, to: 2, orbit: 3, orbitX: Number(centre.x.toFixed(3)), orbitY: Number(centre.y.toFixed(3)) },
      { from: 2, to: 3, orbit: 0, orbitX: 0, orbitY: 0 },
    ]);
  });

  it('lists the passives quests grant beside the nodes, a pick with the reward it is a choice of', () => {
    expect(tree.questRewards).toEqual([
      { skill: 40, name: 'Venom Draught', stats: [], x: 1607.265, y: -149.625, icon: 'Art/A3Potion', unlockText: 'Unlocked in Act 3', description: 'Find the source' },
      {
        skill: 41,
        name: 'Venom Draught of Stone',
        nameMarkup: '[Venom] Draught of Stone',
        stats: ['25% increased Armour'],
        statIds: ['armour_+%'],
        statValues: [25],
        choiceOf: 40,
        icon: 'Art/A3PotionRed',
        unlockText: 'Unlocked in Act 3',
        description: 'Find the source',
      },
      { skill: 42, name: '', stats: [], x: -10, y: 20, icon: 'Art/Unknown', unlockText: '', description: '' },
    ]);
    expect([40, 41, 42].some((skill) => tree.nodes[skill])).toBe(false);
    // Beyond every node, and outside the extent all the same: a view fitted to the tree stays as it was.
    expect(tree.max_x).toBeLessThan(1607);
  });

  it('lists the passives a jewel puts in place of others by skill id', () => {
    expect(tree.jewelPassives).toEqual({
      41: { skill: 41, name: 'Venom Draught of Stone', nameMarkup: '[Venom] Draught of Stone', icon: '', stats: ['25% increased Armour'], statIds: ['armour_+%'], statValues: [25] },
      42: { skill: 42, name: '', icon: '', stats: [] },
    });
  });

  it('draws no arc for a ring the table has no radius for, a spoke or a straight line', () => {
    expect(tree.edges.some((edge) => edge.to === 4 || edge.to === 5)).toBe(false);
    expect(tree.nodes[1]!.out).toEqual([2, 3]);
  });

  it('lists a node reached from two sides once per neighbour, mirrored from the directed .psg edges', () => {
    expect(tree.nodes[3]!.out).toEqual([1, 2, 5, 4, 6]);
    expect(tree.nodes[4]!.out).toEqual([3]);
  });

  it('lights a mastery from every node linked to it, and never one nothing points into', () => {
    expect(tree.nodes[5]).toMatchObject({ isMastery: true, out: [2, 3], name: '' });
    expect(tree.nodes[6]).toMatchObject({ isMastery: true, out: [] });
  });

  it('gives a mastery a pattern only when its group has art with an image', () => {
    expect(tree.nodes[5]!.activeEffectImage).toBeUndefined();
    expect(tree.nodes[6]!.activeEffectImage).toBeUndefined();
  });

  it('puts a node on an orbit the ring table lacks at its group centre', () => {
    expect(tree.nodes[7]).toMatchObject({ orbit: 12, x: 700, y: 0 });
  });

  it('names a stat only when its row resolves, and exports none for a node of none', () => {
    expect(tree.nodes[2]).toMatchObject({ stats: ['3% increased Armour'], statIds: ['armour_+%'], statValues: [3] });
    expect(tree.nodes[3]).toMatchObject({ stats: [] });
    expect(tree.nodes[3]).not.toHaveProperty('statIds');
  });

  it('keeps a recipe with no ingredients and names the ones it cannot find with an empty string', () => {
    expect(tree.nodes[3]!.recipe).toEqual([]);
    expect(tree.nodes[20]!.recipe).toEqual(['Fear', '', '']);
  });

  it('reveals a node by the unlocking passives that exist, without an ascendancy it does not name', () => {
    expect(tree.nodes[10]!.unlockConstraint).toEqual({ nodes: [1] });
  });

  it('gives a Sinister socket without a string id an empty alias', () => {
    expect(tree.nodes[11]).toMatchObject({ sinister: true, noRadius: true, aliasPassiveSocket: '' });
    expect(tree.nodes[11]).not.toHaveProperty('stringId');
  });

  it('exports the picks of a variant node that pass the node rules, in table order', () => {
    expect(tree.nodes[9]!.variantEffects!.map((variant) => variant.effect)).toEqual([31, 30, 32]);
    expect(tree.nodes[12]).not.toHaveProperty('variantEffects');
  });

  it('exports an unnamed pick with an empty name', () => {
    expect(tree.skillOverrides[32]).toEqual({ skill: 32, name: '', icon: '', stats: [] });
  });

  it('exports a pick with only what its row carries, and one with an icon, a flag and an ascendancy in full', () => {
    expect(tree.skillOverrides[30]).toEqual({ skill: 30, name: 'Pick A', icon: '', stats: [] });
    expect(tree.skillOverrides[31]).toEqual({
      id: 'pick_b', skill: 31, name: 'Pick B', icon: 'Art/PickB.dds', isNotable: true, ascendancyId: 'Witch1', stats: [],
    });
  });

  it('keeps every class override whose base node is on the tree, several per class', () => {
    expect(tree.classes[0]!.overridePairs).toEqual({ 13: 20, 15: 14 });
    expect(tree.classes[1]!.overridePairs).toEqual({});
  });

  it('keeps every ascendancy override whose base node is on the tree, several per ascendancy', () => {
    expect(tree.classes[0]!.ascendancies[0]!.overridePairs).toEqual({ 13: 20, 15: 14 });
    expect(tree.classes[1]!.ascendancies[0]).not.toHaveProperty('overridePairs');
  });

  it('adds an override target off the graph as a data-only node, and leaves one already on it alone', () => {
    expect(tree.nodes[20]).toEqual({ skill: 20, name: '', icon: '', stats: [], recipe: ['Fear', '', ''] });
    expect(tree.nodes[14]).toMatchObject({ name: 'Replacement Two', group: 2 });
  });

  it('places each ascendancy disc opposite its class start, and none for a class without one', () => {
    const [witch, mercenary, ranger] = tree.classes;

    expect(witch!.ascendancies[0]!.offsetX).toBeCloseTo(799.2, 6);
    expect(witch!.ascendancies[0]!.offsetY).toBeCloseTo(1065.6, 6);
    expect(mercenary!.ascendancies[0]!.offsetX).toBeCloseTo(-799.2, 6);
    expect(mercenary!.ascendancies[0]!.offsetY).toBeCloseTo(-1065.6, 6);
    expect(ranger!.ascendancies[0]).toMatchObject({ offsetX: 0, offsetY: 0 });
  });

  it('drops the start index of a class the tree does not keep', () => {
    expect(tree.nodes[4]!.classStartIndex).toEqual([1]);
    expect(tree.classes.map((cls) => cls.name)).toEqual(['Witch', 'Mercenary', 'Ranger']);
    // The game's own number, not the index.
    expect(tree.classes.map((cls) => cls.integerId)).toEqual([1, 9, 2]);
  });

  it('lists the jewel slots that resolve to a node', () => {
    expect(tree.jewelSlots).toEqual([16]);
  });

  it('counts weapon-set points from campaign grants only, on top of the level points', () => {
    expect(tree.maxWeaponSetPoints).toBe(8);
    expect(tree.maxBasicPoints).toBe(12);
  });

  it('keeps the roots as the .psg gives them', () => {
    expect(tree.roots).toEqual([{ id: 1, curvature: 7 }]);
  });
});

const without = (path: string): Record<string, Uint8Array> => Object.fromEntries(Object.entries(FILES).filter(([name]) => name !== path));

describe('buildTree inputs', () => {
  it('fails when the base stat descriptions are missing', async () => {
    await expect(buildTree(sourceWith(without('data/statdescriptions/stat_descriptions.csd')))).rejects.toThrow('stat descriptions not found: data/statdescriptions/stat_descriptions.csd');
  });

  it('fails when the passive graph is missing', async () => {
    await expect(buildTree(sourceWith(without('metadata/passiveskillgraph.psg')))).rejects.toThrow('passive skill graph not found: metadata/passiveskillgraph.psg');
  });
});

describe('orbitPosition', () => {
  const psg: Psg = {
    version: 3,
    graphType: 0,
    passivesPerOrbit: [1, 12],
    roots: [],
    groups: [{ x: 100, y: 200, isProxy: false, flag: 0, unknown1: 0, nodes: [] }],
    nodes: [],
  };

  it('puts a node of a missing group at the origin', () => {
    expect(orbitPosition(psg, { group: 5, orbit: 1, orbitIndex: 0 })).toEqual({ x: 0, y: 0 });
  });

  it('puts a node of an orbit the tables lack at its group centre', () => {
    expect(orbitPosition(psg, { group: 0, orbit: 12, orbitIndex: 3 })).toEqual({ x: 100, y: 200 });
  });

  it('puts a node on its ring', () => {
    const { x, y } = orbitPosition(psg, { group: 0, orbit: 1, orbitIndex: 3 });

    expect(x).toBeCloseTo(182, 6);
    expect(y).toBeCloseTo(200, 6);
  });
});

describe('arcCentre', () => {
  it('has no centre for a ring without a radius', () => {
    expect(arcCentre({ x: 0, y: 0 }, { x: 1, y: 0 }, 0, 1)).toBeNull();
  });
});

describe('grantedSkillOf', () => {
  it("gives the gem's key, and nothing for a passive without a skill or a gem the tables lack", () => {
    const items = [{ Id: 'Metadata/Items/Gems/SkillGemExsanguinate' }];

    expect(grantedSkillOf({ GrantedSkill: 0 }, [{ BaseItemType: 0 }], items)).toEqual({ grantedSkill: 'Metadata/Items/Gems/SkillGemExsanguinate' });
    expect([grantedSkillOf({}, [], items), grantedSkillOf({ GrantedSkill: 3 }, [], items), grantedSkillOf({ GrantedSkill: 0 }, [{}], items)]).toEqual([{}, {}, {}]);
  });

  it('refuses items decoded without their id', () => {
    expect(() => grantedSkillOf({ GrantedSkill: 0 }, [{ BaseItemType: 0 }], [{ Name: 'Exsanguinate' }])).toThrow('BaseItemTypes was decoded without Id');
  });
});

describe('grantedStats lookups', () => {
  it('says nothing for a granted skill the gem table or item table cannot name', () => {
    expect(grantedStats({ GrantedSkill: 3 }, [], [])).toEqual([]);
    expect(grantedStats({ GrantedSkill: 0 }, [{}], [])).toEqual([]);
    expect(grantedStats({ GrantedSkill: 0 }, [{ BaseItemType: 0 }], [{}])).toEqual([]);
  });

  it('says nothing for a granted item the item table cannot name', () => {
    expect(grantedStats({ GrantedItem: 4 }, [], [])).toEqual([]);
  });
});
