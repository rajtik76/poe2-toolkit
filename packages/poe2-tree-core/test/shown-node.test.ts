/** What a node shows under a build ({@link shownNode}) and the search built on it ({@link searchNodes}). */

import { describe, expect, it } from 'vitest';
import { overrideTargetIds, searchNodes, shownNode } from '../src/index.js';
import type { AscendancyDef, ClassDef, TreeData, TreeNode } from '../src/index.js';

function node(skill: number, extra: Partial<TreeNode> = {}): TreeNode {
  return { skill, group: 1, orbit: 0, orbitIndex: 0, x: 0, y: 0, connections: [], name: `Node ${skill}`, icon: `Art/${skill}.png`, stats: [], ...extra };
}

function ascendancy(id: string, extra: Partial<AscendancyDef> = {}): AscendancyDef {
  return { id, name: id, internalId: id, image: '', worldAnchor: { x: 0, y: 0 }, size: { width: 1500, height: 1500 }, ...extra };
}

function data(): TreeData {
  return {
    version: '1_0',
    constants: { centreInnerRadius: 130 },
    groups: { 1: { x: 0, y: 0, orbits: [0], nodes: [] } },
    nodes: {
      1: node(1, { name: 'WITCH', classesStart: ['Witch'] }),
      2: node(2, { name: 'Heavy Blow', stats: ['20% increased Melee Damage'] }),
      // Shown as node 900 by the Witch.
      3: node(3, { name: 'Raw Power', stats: ['10% increased Spell Damage'] }),
      // Generic attribute node.
      4: node(4, {
        name: 'Attribute',
        isAttribute: true,
        stats: ['+5 to any Attribute'],
        options: [
          { id: 41, name: 'Strength', stats: ['+5 to Strength'], icon: 'Art/str.png' },
          { id: 42, name: 'Intelligence', stats: ['+5 to Intelligence'], icon: 'Art/int.png' },
        ],
      }),
      // Variant node.
      5: node(5, {
        name: 'Path Seeker',
        isMultipleChoiceVariant: true,
        options: [
          { id: 51, name: 'Path of the Sorceress', stats: ['Sorceress start'], icon: 'Art/sorc.png' },
          { id: 52, name: 'Path of the Warrior', stats: ['Warrior start'], icon: 'Art/war.png' },
        ],
      }),
      6: node(6, { name: 'Hidden Socket', isJewelSocket: true, noRadius: true }),
      7: node(7, { name: 'Locked Conduit', conditional: true, unlockNodes: [2] }),
      // GGG keeps a few nodes outside any group: nothing places them, so the tree never draws them.
      8: node(8, { name: 'Groupless Smash', group: -1 }),
      // Shown as node 902, which has no icon of its own.
      9: node(9, { name: 'Iconic', icon: 'Art/iconic.png' }),
      100: node(100, { name: 'Lich', isAscendancyStart: true, ascendancyName: 'Lich' }),
      101: node(101, { name: 'Price of Power', stats: ['a'], ascendancyName: 'Lich', isNotable: true }),
      200: node(200, { name: 'Titan Power', ascendancyName: 'Titan' }),
      // Override targets: off the tree, only lend their text.
      900: node(900, { name: 'Witch Power', stats: ['Witch stat'], icon: 'Art/witch.png' }),
      901: node(901, { name: 'Steward of Kulemak', stats: ['b'], icon: 'Art/steward.png' }),
      902: node(902, { name: 'Iconless', icon: '' }),
    },
    classes: [
      {
        name: 'Witch',
        id: 0,
        startNode: 1,
        overridePairs: { 3: 900, 9: 902 },
        ascendancies: [ascendancy('Lich'), ascendancy('Abyssal Lich', { replaces: 'Lich', overridePairs: { 101: 901 } })],
      } as unknown as ClassDef,
      { name: 'Warrior', id: 1, startNode: 10, ascendancies: [ascendancy('Titan')] } as unknown as ClassDef,
    ],
    jewelSlots: [],
    bounds: { minX: 0, minY: 0, maxX: 1, maxY: 1 },
  };
}

const contains = (needle: string) => (text: string) => text.toLowerCase().includes(needle.toLowerCase());

describe('shownNode', () => {
  const tree = data();

  it('returns undefined for an unknown id and the base node without a build', () => {
    expect(shownNode(tree, 999)).toBeUndefined();
    expect(shownNode(tree, 3)).toBe(tree.nodes[3]);
  });

  it('applies the class and the active ascendancy override, keeping geometry and kind flags', () => {
    expect(shownNode(tree, 3, { classId: 0, allocated: [] })?.name).toBe('Witch Power');
    expect(shownNode(tree, 3, { classId: 1, allocated: [] })?.name).toBe('Raw Power');

    const steward = shownNode(tree, 101, { classId: 0, ascendId: 'Abyssal Lich', allocated: [] })!;
    expect(steward).toMatchObject({ skill: 101, name: 'Steward of Kulemak', stats: ['b'], icon: 'Art/steward.png', isNotable: true, ascendancyName: 'Lich' });
  });

  it('keeps the base icon when the override has none', () => {
    expect(shownNode(tree, 9, { classId: 0, allocated: [] })).toMatchObject({ name: 'Iconless', icon: 'Art/iconic.png' });
  });

  it('shows the Str/Dex/Int pick of an attribute node', () => {
    expect(shownNode(tree, 4, { allocated: [4], attributeChoices: { 4: 'int' } })).toMatchObject({
      name: 'Intelligence',
      stats: ['+5 to Intelligence'],
      icon: 'Art/int.png',
      isAttribute: true,
    });
  });

  it('keeps the shown icon when the pick has none', () => {
    const tree = data();
    tree.nodes[4]!.options![0]!.icon = '';
    expect(shownNode(tree, 4, { allocated: [4], attributeChoices: { 4: 'str' } })).toMatchObject({ name: 'Strength', icon: 'Art/4.png' });
  });

  it('shows the pick of an allocated variant node, its first option until one is picked', () => {
    expect(shownNode(tree, 5, { allocated: [] })?.name).toBe('Path Seeker');
    expect(shownNode(tree, 5, { allocated: [5] })?.name).toBe('Path of the Sorceress');
    expect(shownNode(tree, 5, { allocated: [5], variantChoices: { 5: 52 } })?.stats).toEqual(['Warrior start']);
  });

  it('takes the marked-up name and lines and the recipe with what it shows, and drops the base node\'s when the shown ones have none', () => {
    const marked = data();
    marked.nodes[3] = { ...marked.nodes[3]!, stats: ['10% increased Spell Damage'], statsMarkup: ['10% increased [Spell] Damage'], recipe: ['Ire'] };
    marked.nodes[9] = { ...marked.nodes[9]!, recipe: ['Fear'] };
    marked.nodes[902] = { ...marked.nodes[902]!, recipe: ['Greed'] };
    marked.nodes[3] = { ...marked.nodes[3]!, flavourText: 'Base lore' };
    marked.nodes[900] = { ...marked.nodes[900]!, flavourText: 'Witch lore' };
    marked.nodes[5] = {
      ...marked.nodes[5]!,
      flavourText: 'Seeker lore',
      options: [marked.nodes[5]!.options![0]!, { ...marked.nodes[5]!.options![1]!, flavourText: 'Warrior lore' }],
    };
    marked.nodes[900] = { ...marked.nodes[900]!, nameMarkup: '[Witch] Power', stats: ['Witch Hit'], statsMarkup: ['Witch [Hit]'] };
    marked.nodes[4] = { ...marked.nodes[4]!, statsMarkup: ['+5 to any [Attributes|Attribute]'] };

    expect(shownNode(marked, 3)?.statsMarkup).toEqual(['10% increased [Spell] Damage']);
    // An override shows its own anointment, or none: never the base node's.
    expect(shownNode(marked, 3, { classId: 0, allocated: [] })).not.toHaveProperty('recipe');
    expect(shownNode(marked, 9, { classId: 0, allocated: [] })?.recipe).toEqual(['Greed']);
    // Its flavour text too: the override's, a pick's, or none.
    expect(shownNode(marked, 3, { classId: 0, allocated: [] })?.flavourText).toBe('Witch lore');
    expect(shownNode(marked, 5, { allocated: [5], variantChoices: { 5: 52 } })?.flavourText).toBe('Warrior lore');
    expect(shownNode(marked, 5, { allocated: [5] })).not.toHaveProperty('flavourText');
    expect(shownNode(marked, 3, { classId: 0, allocated: [] })).toMatchObject({
      name: 'Witch Power',
      nameMarkup: '[Witch] Power',
      stats: ['Witch Hit'],
      statsMarkup: ['Witch [Hit]'],
    });
    marked.nodes[4] = { ...marked.nodes[4]!, nameMarkup: '[Attributes|Attribute]' };
    const picked = shownNode(marked, 4, { allocated: [4], attributeChoices: { 4: 'int' } })!;
    expect(picked.name).toBe('Intelligence');
    expect(picked).not.toHaveProperty('statsMarkup');
    expect(picked).not.toHaveProperty('nameMarkup');
  });
});

describe('overrideTargetIds', () => {
  it('collects every class and ascendancy override target', () => {
    expect(overrideTargetIds(data())).toEqual(new Set([900, 901, 902]));
  });
});

describe('searchNodes', () => {
  const tree = data();

  it('matches name and stat text through the predicate', () => {
    expect(searchNodes(tree, contains('heavy'))).toEqual(new Set([2]));
    expect(searchNodes(tree, contains('melee damage'))).toEqual(new Set([2]));
  });

  it('matches what the build shows, not the base row', () => {
    const witch = { classId: 0, allocated: [] };
    expect(searchNodes(tree, contains('witch power'), witch)).toEqual(new Set([3]));
    expect(searchNodes(tree, contains('raw power'), witch)).toEqual(new Set());
    expect(searchNodes(tree, contains('raw power'))).toEqual(new Set([3]));
  });

  it('matches an allocated attribute or variant node on its pick', () => {
    expect(searchNodes(tree, contains('intelligence'), { allocated: [4], attributeChoices: { 4: 'int' } })).toEqual(new Set([4]));
    expect(searchNodes(tree, contains('warrior start'), { allocated: [5], variantChoices: { 5: 52 } })).toEqual(new Set([5]));
  });

  it('never matches an override target, a class start, a hidden socket or a locked node', () => {
    expect(searchNodes(tree, contains('steward'))).toEqual(new Set());
    expect(searchNodes(tree, contains('witch'))).toEqual(new Set());
    expect(searchNodes(tree, contains('hidden socket'))).toEqual(new Set());
    expect(searchNodes(tree, contains('locked conduit'))).toEqual(new Set());
    expect(searchNodes(tree, contains('smash'))).toEqual(new Set());
    expect(searchNodes(tree, contains('locked conduit'), { allocated: [2] })).toEqual(new Set([7]));
  });

  it('matches only the active disc among ascendancy nodes, a replacing ascendancy resolved to the disc it plays on', () => {
    const power = contains('power');
    expect(searchNodes(tree, power)).toEqual(new Set([3]));
    expect(searchNodes(tree, power, { classId: 1, ascendId: 'Titan', allocated: [] })).toEqual(new Set([3, 200]));
    expect(searchNodes(tree, contains('price of power'), { classId: 0, ascendId: 'Lich', allocated: [] })).toEqual(new Set([101]));
    expect(searchNodes(tree, contains('steward'), { classId: 0, ascendId: 'Abyssal Lich', allocated: [] })).toEqual(new Set([101]));
  });
});
