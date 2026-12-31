import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import { equipmentOptions, shownNode } from '../src/index.js';
import type { ClassDef, JewelInfo, TreeData, TreeNode } from '../src/index.js';

function node(skill: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 0, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: '', icon: '', stats: [], ...extra };
}

/** Giant's Blood, Arcane Archery, Manifold Master, Unfurled Finger, a plain node, and a variant node whose pick gives Instruments of Power. */
function data(): TreeData {
  return {
    version: '1_0',
    constants: { centreInnerRadius: 130 },
    groups: { 0: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      1: node(1, { name: "Giant's Blood", isKeystone: true, statIds: ['keystone_giants_blood'] }),
      2: node(2, { name: 'Arcane Archery', isKeystone: true, statIds: ['keystone_arcane_archery'] }),
      3: node(3, { name: 'Manifold Master', statIds: ['enable_third_weapon_set', 'global_weapon_attribute_requirements_+%'] }),
      4: node(4, { name: 'Unfurled Finger', statIds: ['enable_ring_slot_3'] }),
      5: node(5, { name: 'Life' }),
      7: node(7, { name: "Hunter's Talisman", stats: ['+1 Charm Slot'], statIds: ['num_charm_slots'] }),
      8: node(8, { name: 'Intricate Sigils', stats: ['+1 Charm Slot', '20% more Charm Charges gained'] }),
      6: node(6, {
        name: 'Choice',
        isMultipleChoiceVariant: true,
        options: [
          { id: 60, name: 'Staves', icon: '', stats: ['You can equip a Focus while wielding a Staff'], statIds: ['can_equip_staff_with_focus'] },
          { id: 61, name: 'Sceptres', icon: '', stats: ['You can equip a non-Unique Sceptre while wielding a Talisman'], statIds: ['keystone_lord_of_the_wilds'] },
        ],
      }),
    },
    classes: [{ name: 'Ranger', startNode: 5, ascendancies: [] } as unknown as ClassDef],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
  } as unknown as TreeData;
}

describe('equipmentOptions', () => {
  it('gives two weapon sets, no third ring and no off hand rule for a tree of none', () => {
    expect(equipmentOptions(data(), { allocated: [5, 99] })).toEqual({ weaponSets: 2, thirdRing: false, charmSlots: 0, offHandRules: [], tattoos: false });
  });

  it('reads the allocated nodes by their stats: the third set, the third ring, the off hand rules in their order', () => {
    expect(equipmentOptions(data(), { allocated: [2, 1, 3, 4] })).toEqual({ weaponSets: 3, thirdRing: true, charmSlots: 0, offHandRules: ['giantsBlood', 'arcaneArchery'], tattoos: false });
  });

  it('says whether a node gives the sockets of the runes on the body', () => {
    const tree = data();

    tree.nodes[9] = node(9, { name: 'Runic Meridians', statIds: ['enable_chakras'] });
    expect([equipmentOptions(tree, { allocated: [9] }).tattoos, equipmentOptions(tree, { allocated: [5] }).tattoos]).toEqual([true, false]);
  });

  it('sums the charm slots the nodes add', () => {
    expect(equipmentOptions(data(), { allocated: [7] }).charmSlots).toBe(1);
    expect(equipmentOptions(data(), { allocated: [7, 8, 5] }).charmSlots).toBe(2);
  });

  it('counts the charm slot of a quest reward, listed itself or as the pick of its choice, once', () => {
    const tree: TreeData = {
      ...data(),
      questRewards: [
        { skill: 70, name: 'Clan Relics', stats: [] },
        { skill: 71, name: 'Kabala Clan Relic', stats: ['+1 Charm Slot', '30% increased Charm Charges gained'], choiceOf: 70 },
        { skill: 72, name: 'Sun Clan Relic', stats: ['30% increased Charm Effect Duration', '+1 Charm Slot'], choiceOf: 70 },
      ],
    };
    const slots = (allocated: number[], variantChoices?: Record<number, number>): number => equipmentOptions(tree, { allocated, ...(variantChoices && { variantChoices }) }).charmSlots;

    expect(slots([71])).toBe(1);
    expect(slots([70], { 70: 72 })).toBe(1);
    expect(slots([70, 72], { 70: 72 })).toBe(1);
    expect(slots([70, 7], { 70: 71 })).toBe(2);
    expect(slots([70])).toBe(0);
    expect(slots([5])).toBe(0);
  });

  it("counts a variant node's pick, its first without one", () => {
    expect(equipmentOptions(data(), { allocated: [6] }).offHandRules).toEqual(['instrumentsOfPower']);
    expect(equipmentOptions(data(), { allocated: [6], variantChoices: { 6: 61 } }).offHandRules).toEqual(['lordOfTheWilds']);
  });

  it('counts the keystone a jewel gives by its line, in an allocated socket alone', () => {
    const crucible = (...mods: string[]): JewelInfo => ({ name: 'Flesh Crucible', rarity: 'UNIQUE', base: 'Metadata/Items/Jewels/JewelDiamond', mods });
    const rules = (allocated: number[], jewels: Record<number, JewelInfo>) => equipmentOptions(data(), { allocated, jewels }).offHandRules;

    expect(rules([5], { 5: crucible("Giant's Blood") })).toEqual(['giantsBlood']);
    // With the game's markup, or both lines in one.
    expect(rules([5], { 5: crucible("[GiantsBlood|Giant's Blood]\nArcane Archery") })).toEqual(['giantsBlood', 'arcaneArchery']);
    // The keystone allocated too: one rule.
    expect(rules([1, 5], { 5: crucible("Giant's Blood") })).toEqual(['giantsBlood']);
    expect(rules([1], { 5: crucible("Giant's Blood") })).toEqual(['giantsBlood']);
    expect(rules([4], { 5: crucible("Giant's Blood") })).toEqual([]);
    // From Nothing names one without giving it; a node of another kind is none.
    expect(rules([5], { 5: crucible("Passives in Radius of Giant's Blood can be Allocated") })).toEqual([]);
    expect(equipmentOptions(data(), { allocated: [5], jewels: { 5: crucible('Manifold Master') } }).weaponSets).toBe(2);
  });

  it('shows a pick with its stat ids, a pick of none without the node\'s', () => {
    const tree = data();

    expect(shownNode(tree, 6, { allocated: [6], variantChoices: { 6: 60 } })?.statIds).toEqual(['can_equip_staff_with_focus']);
    tree.nodes[6] = { ...tree.nodes[6]!, options: [{ id: 61, name: 'Valued', icon: '', stats: ['A'], statIds: ['a'], statValues: [7] }] };
    expect(shownNode(tree, 6, { allocated: [6], variantChoices: { 6: 61 } })?.statValues).toEqual([7]);
    tree.nodes[6] = { ...tree.nodes[6]!, statIds: ['stale'], statValues: [1], options: [{ id: 62, name: 'Bare', icon: '', stats: [] }] };
    expect(shownNode(tree, 6, { allocated: [6] })?.statIds).toBeUndefined();
    expect(shownNode(tree, 6, { allocated: [6] })?.statValues).toBeUndefined();
  });
});

describe('normalizeGggTree, stat ids', () => {
  it("keeps tree-extractor's stat ids on a node and a variant pick, its override's first", () => {
    const raw = {
      tree: '1_0',
      classes: [],
      groups: { 1: { x: 0, y: 0, orbits: [0], nodes: ['1', '2'] } },
      nodes: {
        1: { skill: 1, name: "Giant's Blood", stats: ['You can wield Two-Handed Axes, Maces and Swords in one hand'], statIds: ['keystone_giants_blood'], statValues: [1], group: 1, orbit: 0, orbitIndex: 0 },
        2: {
          skill: 2,
          name: 'Choice',
          group: 1,
          orbit: 0,
          orbitIndex: 0,
          isMultipleChoiceVariant: true,
          variantEffects: [
            { effect: 20, stats: ['A'], statIds: ['from_variant'], statValues: [2] },
            { effect: 21, stats: ['B'], statIds: ['from_variant'], statValues: [3] },
            { effect: 22, stats: ['C'] },
          ],
        },
      },
      skillOverrides: { 21: { skill: 21, name: 'B', stats: ['B'], statIds: ['from_override'], statValues: [4] } },
      min_x: 0,
      min_y: 0,
      max_x: 0,
      max_y: 0,
    } as unknown as GggTreeJson;
    const tree = normalizeGggTree(raw, '1.0');

    expect(tree.nodes[1]?.statIds).toEqual(['keystone_giants_blood']);
    expect(tree.nodes[1]?.statValues).toEqual([1]);
    expect(tree.nodes[2]?.statIds).toBeUndefined();
    expect(tree.nodes[2]?.options?.map((option) => option.statValues)).toEqual([[2], [4], undefined]);
    expect(tree.nodes[2]?.options?.map((option) => option.statIds)).toEqual([['from_variant'], ['from_override'], undefined]);
  });
});
