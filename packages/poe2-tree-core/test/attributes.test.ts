/** What an attribute node may grant: Str/Dex/Int, and the options a passive opens (the Pathfinder's Traveller's Wisdom). */

import { describe, expect, it } from 'vitest';
import { normalizeGggTree } from '../src/ggg/normalize.js';
import type { GggTreeJson } from '../src/ggg/normalize.js';
import {
  attributeOptions,
  chooseAttribute,
  clearAscendancyAllocation,
  pruneAllocation,
  shownNode,
  toggleAllocationInMode,
  toggleAscendancyAllocation,
} from '../src/index.js';

const START = 1;
const ATTRIBUTE = 2;
const PLAIN = 3;
const ASC_START = 100;
const WISDOM = 46454;
const STRENGTH = 26297;
const DAMAGE = 46793;
const DEFENCES = 44242;

/** The Ranger's start - an attribute node - a plain one, and the Pathfinder's start - Traveller's Wisdom. */
function raw(): GggTreeJson {
  return {
    groups: { 0: { x: 0, y: 0 } },
    nodes: {
      [START]: { skill: START, group: 0, name: 'RANGER', classStartIndex: [0], out: [ATTRIBUTE] },
      [ATTRIBUTE]: { skill: ATTRIBUTE, group: 0, name: 'Attribute', icon: 'Art/any.png', stats: ['+5 to any Attribute'], isGenericAttribute: true, out: [PLAIN] },
      [PLAIN]: { skill: PLAIN, group: 0, name: 'Plain' },
      [ASC_START]: { skill: ASC_START, group: 0, name: 'Pathfinder', x: 0, y: 0, ascendancyId: 'Ranger3', isAscendancyStart: true, out: [WISDOM] },
      [WISDOM]: { skill: WISDOM, group: 0, name: "Traveller's Wisdom", ascendancyId: 'Ranger3', isNotable: true },
    },
    classes: [{ name: 'Ranger', base_str: 7, base_dex: 15, base_int: 7, ascendancies: [{ id: 'Ranger3', name: 'Pathfinder' }] }],
    skillOverrides: {
      [DEFENCES]: { skill: DEFENCES, name: 'Defences', icon: 'Art/extra.png', stats: ['5% increased [Armour]'] },
      [DAMAGE]: { skill: DAMAGE, name: 'Damage', icon: 'Art/extra.png', stats: ['5% increased Damage'], statIds: ['damage_+%'] },
      [STRENGTH]: { id: 'generic_attribute_strength', skill: STRENGTH, name: 'Strength', icon: 'Art/str.png', stats: ['+5 to Strength'] },
      57022: { id: 'generic_attribute_intelligence', skill: 57022, name: 'Intelligence', icon: 'Art/int.png', stats: ['+5 to Intelligence'] },
    },
    extraAttributeOptions: [{ effect: DAMAGE, unlockNodes: [WISDOM] }, { effect: DEFENCES, unlockNodes: [WISDOM] }],
    min_x: 0,
    min_y: 0,
    max_x: 1,
    max_y: 1,
  };
}

const data = normalizeGggTree(raw(), '1_0');
const attribute = data.nodes[ATTRIBUTE]!;
const build = { classId: 0, ascendId: 'Pathfinder', allocated: [ATTRIBUTE, PLAIN, WISDOM], weaponSets: {} };
const picked = chooseAttribute(data, build, ATTRIBUTE, DAMAGE);

describe('attributeOptions', () => {
  it('has the options a passive opens only with it allocated, in the order of the data', () => {
    expect(attributeOptions(attribute, [ATTRIBUTE]).map(({ name }) => name)).toEqual(['Strength', 'Intelligence']);
    expect(attributeOptions(attribute, build.allocated).map(({ name }) => name)).toEqual(['Strength', 'Intelligence', 'Damage', 'Defences']);
  });

  it('keeps them apart from the ones every build has, with what opens them', () => {
    expect(attribute.options!.map(({ name }) => name)).toEqual(['Strength', 'Intelligence']);
    expect(attribute.conditionalOptions).toEqual([
      { id: DAMAGE, name: 'Damage', stats: ['5% increased Damage'], statIds: ['damage_+%'], icon: 'Art/extra.png', unlockNodes: [WISDOM] },
      { id: DEFENCES, name: 'Defences', stats: ['5% increased Armour'], statsMarkup: ['5% increased [Armour]'], icon: 'Art/extra.png', unlockNodes: [WISDOM] },
    ]);
  });

  it('has none for another node, nor for an attribute node of data without options', () => {
    expect(attributeOptions(data.nodes[PLAIN]!, build.allocated)).toEqual([]);

    const bare = normalizeGggTree({ ...raw(), skillOverrides: {}, extraAttributeOptions: [] }, '1_0');

    expect(attributeOptions(bare.nodes[ATTRIBUTE]!, build.allocated)).toEqual([]);
  });
});

describe('chooseAttribute', () => {
  it('stores an option a passive opens by its skill id, and the node shows it', () => {
    expect(picked).toEqual({ ...build, attributeChoices: {}, variantChoices: { [ATTRIBUTE]: DAMAGE } });
    expect(shownNode(data, ATTRIBUTE, picked)).toMatchObject({ skill: ATTRIBUTE, name: 'Damage', stats: ['5% increased Damage'], statIds: ['damage_+%'], icon: 'Art/extra.png', isAttribute: true });
  });

  it('stores an attribute as before, in place of the other pick', () => {
    const strength = chooseAttribute(data, picked, ATTRIBUTE, STRENGTH);

    expect(strength).toEqual({ ...build, attributeChoices: { [ATTRIBUTE]: 'str' }, variantChoices: {} });
    expect(shownNode(data, ATTRIBUTE, strength)?.name).toBe('Strength');
    expect(chooseAttribute(data, strength, ATTRIBUTE, DAMAGE)).toEqual(picked);
  });

  it('changes nothing for an option not open, a node not allocated or of another kind, or an unknown one', () => {
    const without = { ...build, allocated: [ATTRIBUTE] };

    expect(chooseAttribute(data, without, ATTRIBUTE, DAMAGE)).toBe(without);
    expect(chooseAttribute(data, build, ATTRIBUTE, 999)).toBe(build);
    expect(chooseAttribute(data, build, PLAIN, STRENGTH)).toBe(build);
    expect(chooseAttribute(data, build, 999, STRENGTH)).toBe(build);
    expect(chooseAttribute(data, { ...build, allocated: [] }, ATTRIBUTE, STRENGTH)).toEqual({ ...build, allocated: [] });
  });
});

describe('a pick whose passive is gone', () => {
  it('is not shown: the node shows its attribute, or none', () => {
    const stale = { allocated: [ATTRIBUTE], variantChoices: { [ATTRIBUTE]: DAMAGE } };

    expect(shownNode(data, ATTRIBUTE, stale)?.name).toBe('Attribute');
    expect(shownNode(data, ATTRIBUTE, { ...stale, attributeChoices: { [ATTRIBUTE]: 'int' } })?.name).toBe('Intelligence');
  });

  it('goes with the passive, by a click on it or with its whole ascendancy', () => {
    const clicked = toggleAscendancyAllocation(data, 'Pathfinder', picked, WISDOM, START);

    expect(clicked).toEqual({ allocated: [ATTRIBUTE, PLAIN], weaponSets: {}, variantChoices: {} });
    expect(clearAscendancyAllocation(data, picked, 'Pathfinder', START)).toEqual(clicked);
  });

  it('stays through a change elsewhere, and goes with its node', () => {
    expect(toggleAllocationInMode(data, START, picked, PLAIN, 0).variantChoices).toEqual({ [ATTRIBUTE]: DAMAGE });
    expect(toggleAllocationInMode(data, START, picked, ATTRIBUTE, 0).variantChoices).toEqual({});
  });

  it('is pruned from a build that has it without the passive, and a sound build comes back as it is', () => {
    const stale = { allocated: [ATTRIBUTE], weaponSets: {}, variantChoices: { [ATTRIBUTE]: DAMAGE } };

    expect(pruneAllocation(data, START, stale)).toEqual({ ...stale, variantChoices: {} });
    expect(pruneAllocation(data, START, picked)).toBe(picked);
  });
});
