/** An item as item-core holds it, as buildTooltip's item input. */

import type { CoreAugment, CoreBase, ItemInstance, UniqueDefinition } from '@poe2-toolkit/item-core';
import { describe, expect, it } from 'vitest';

import { buildTooltip, itemInstanceInput } from '../src/index';
import type { ItemInstanceData, TooltipAugment, TooltipItem, Line } from '../src/index';
import { augment, DATA, DESCRIPTIONS, item, mod, RUNE_DESCRIPTIONS } from './fixture';

const base = (extra: Partial<TooltipItem> = {}): TooltipItem & CoreBase => ({
  ...item(extra),
  itemClass: 'Helmet',
  classFlags: ['ARMOUR'],
  maxSockets: 1,
  maxQuality: 20,
});

const core = (extra: Partial<TooltipAugment> = {}): TooltipAugment & CoreAugment => ({
  ...augment(extra),
  slotClasses: { Helmets: ['Helmet'] },
  slotFlags: { Helmets: null },
  limit: null,
  socketBound: false,
  canSocketInUniqueItems: true,
  canSocketInJewellery: true,
  canSocketInCorruptedSanctified: true,
});

const DATA_IN: ItemInstanceData = {
  items: {
    'Iron Hat': base({ implicits: ['HatLife', 'HatMana'] }),
    'Crown of Eyes': base({ rarity: 'unique', flavourText: ['Eyes everywhere.'] }),
  },
  augments: { 'Iron Rune': core({ effects: ['Helmets: +5 to Strength'] }) },
  mods: { HatLife: mod([['base_maximum_life', 10, 20]]), HatMana: mod([['base_maximum_mana', 5, 9]]), Fire: mod([['base_fire_damage_resistance_%', 6, 10]]) },
};

const hat = (extra: Partial<ItemInstance> = {}): ItemInstance => ({ base: 'Iron Hat', rarity: 'rare', sockets: [null], ...extra });
const text = (line: Line): string => line.map((span) => span.text).join('');

describe('itemInstanceInput', () => {
  it("gives the base, its rarity, the implicits at their rolls (the others at their range) and the explicits", () => {
    const input = itemInstanceInput(DATA_IN, hat({ quality: 20, implicits: [{ id: 'HatLife', values: [15] }], explicits: [{ id: 'Fire', values: [8] }] }));

    expect(input).toEqual({
      kind: 'item',
      name: 'Iron Hat',
      item: DATA_IN.items['Iron Hat'],
      mods: DATA_IN.mods,
      rarity: 'rare',
      quality: 20,
      implicits: [{ id: 'HatLife', values: [15] }, 'HatMana'],
      explicits: [{ id: 'Fire', values: [8] }],
    });
  });

  it('gives its enchantments with the passives that name them, and a mirrored or foil item as such', () => {
    const enchants = [{ id: 'HatLife', values: [15] }];
    const passives = { 57190: { name: 'Doomsayer' } };

    expect(itemInstanceInput({ ...DATA_IN, passives }, hat({ enchants, mirrored: true, hinekorasLock: true, foil: true }))).toMatchObject({ enchants, passives, mirrored: true, hinekorasLock: true, foil: true });
  });

  it("gives a quality its kind from item-extractor's, and throws for one the data lacks", () => {
    const mana = { name: 'Quality (Mana Modifiers)', itemClasses: ['Helmet'], tags: ['mana'], implicits: true, explicits: true };
    const catalysed = hat({ quality: 20, qualityType: 'Mana' });

    expect(itemInstanceInput({ ...DATA_IN, qualityTypes: { Mana: mana } }, catalysed)).toMatchObject({ quality: 20, qualityType: mana });
    expect(() => itemInstanceInput(DATA_IN, catalysed)).toThrow('no quality type "Mana"');
  });

  it("gives a unique by its base, the unique's name as its title and its flavour text, and a corrupted item as such", () => {
    const input = itemInstanceInput(DATA_IN, hat({ rarity: 'unique', unique: 'Crown of Eyes', corrupted: true }));

    expect(input).toMatchObject({ name: 'Iron Hat', title: 'Crown of Eyes', flavourText: ['Eyes everywhere.'], rarity: 'unique', corrupted: true });
    expect(itemInstanceInput(DATA_IN, hat({ corrupted: true, twiceCorrupted: true }))).toMatchObject({ corrupted: true, twiceCorrupted: true });
    expect(itemInstanceInput(DATA_IN, hat({ sanctified: true, itemLevel: 80 }))).toMatchObject({ sanctified: true, itemLevel: 80 });
  });

  it('gives a unique pair of gloves on Fists of Stone its transformed mods, and no flavour text', () => {
    const data: ItemInstanceData = {
      ...DATA_IN,
      items: { ...DATA_IN.items, Fists: base({ implicits: ['Wrap'] }) },
      mods: { ...DATA_IN.mods, Wrap: { ...mod([['base_maximum_life', 3, 3]]), transformedFrom: null }, WrapFire: { ...mod([['base_maximum_mana', 7, 9]]), transformedFrom: 'Fire' } },
      uniques: [{ unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [{ id: 'Fire', rolls: [[1, 2]] }] }],
    };
    const worn = hat({ base: 'Fists', rarity: 'unique', unique: 'Crown of Eyes', implicits: [{ id: 'Wrap', values: [3] }], explicits: [{ id: 'WrapFire', values: [8] }] });

    expect(itemInstanceInput(data, worn)).toMatchObject({ name: 'Fists', title: 'Crown of Eyes', flavourText: null, implicits: [{ id: 'Wrap', values: [3] }], explicits: [{ id: 'WrapFire', values: [8] }] });
  });

  it('gives the augments in its sockets and their slots that apply to it, and what writes them', () => {
    const descriptions = DESCRIPTIONS as unknown as NonNullable<ItemInstanceData['descriptions']>;
    const input = itemInstanceInput({ ...DATA_IN, descriptions, modLadders: {} }, hat({ sockets: ['Iron Rune'] }));

    expect(input).toMatchObject({ augments: [{ id: 'Iron Rune', slots: ['Helmets'] }], augmentData: DATA_IN.augments, augmentSlots: ['Helmets'], descriptions, modLadders: {} });
    expect(buildTooltip(input!, DATA).sections.flat().map(text)).toContain('+5 to Strength');
    expect(input).not.toHaveProperty('bones');
    expect(itemInstanceInput({ ...DATA_IN, bones: [] }, hat())).toHaveProperty('bones', []);
  });

  it('gives nothing for a base or a unique the data does not have', () => {
    expect(itemInstanceInput(DATA_IN, hat({ base: 'Nothing' }))).toBeNull();
    expect(itemInstanceInput(DATA_IN, hat({ unique: 'Nowhere' }))).toBeNull();
  });

  it("draws an item as the row of its base's name it names, its implicits the row's; none for a row there is not", () => {
    const row = { ...base({ implicits: ['HatMana'] }), id: 'IronHat2' };
    const data: ItemInstanceData = { ...DATA_IN, items: { ...DATA_IN.items, 'Iron Hat': { ...base({ implicits: ['HatLife'] }), baseVariants: [row] } } };

    expect(itemInstanceInput(data, hat({ baseVariant: 'IronHat2' }))).toMatchObject({ name: 'Iron Hat', item: row, implicits: ['HatMana'] });
    expect(itemInstanceInput(data, hat({ baseVariant: 'IronHat9' }))).toBeNull();
  });

  it('takes a base of no implicits', () => {
    expect(itemInstanceInput(DATA_IN, hat({ base: 'Crown of Eyes' }))?.implicits).toEqual([]);
  });

  it("gives a unique with a definition its own implicits, its lines' ranges and its text lines, at its picks", () => {
    const uniques: UniqueDefinition[] = [
      {
        unique: 'Crown of Eyes',
        base: 'Iron Hat',
        implicits: [{ id: 'HatMana' }],
        explicits: [{ id: 'Fire', rolls: [[8, 9]] }, { text: 'Sees all' }, { id: 'HatLife', when: { eye: ['open'] } }, { text: 'Opened', when: { eye: ['open'] } }],
        choices: [{ id: 'eye', label: 'Eye', options: [{ id: 'shut', label: 'Shut' }, { id: 'open', label: 'Open' }] }],
      },
    ];
    const descriptions = [DESCRIPTIONS, RUNE_DESCRIPTIONS] as unknown as NonNullable<ItemInstanceData['descriptions']>;
    const crown = hat({ rarity: 'unique', unique: 'Crown of Eyes', implicits: [{ id: 'HatMana', values: [7] }], explicits: [{ id: 'Fire', values: [9] }], picks: { eye: 'shut' } });
    const input = itemInstanceInput({ ...DATA_IN, uniques, descriptions }, crown)!;

    // Its own implicit, not the base's two; the fire resistance with the definition's range; its text after its mods.
    expect(input.implicits).toEqual([{ id: 'HatMana', values: [7] }]);
    expect(input.explicits).toEqual([{ id: 'Fire', values: [9], ranges: [[8, 9]] }, { text: 'Sees all' }]);
    expect(buildTooltip(input, DATA).sections.flat().map(text)).toEqual(expect.arrayContaining(['+7 to maximum Mana', '+9% to Fire Resistance', 'Sees all']));
    expect(buildTooltip({ ...input, advanced: true }, DATA).sections.flat().map(text)).toEqual(expect.arrayContaining(['Prefix+9(8-9)% to Fire Resistance', 'Sees all']));
    // Picked otherwise: the lines of that option come with it.
    expect(itemInstanceInput({ ...DATA_IN, uniques }, { ...crown, picks: { eye: 'open' } })?.explicits).toEqual([
      { id: 'Fire', values: [9], ranges: [[8, 9]] },
      { text: 'Sees all' },
      { text: 'Opened' },
    ]);
    // Picks its definition no longer offers: no input.
    expect(itemInstanceInput({ ...DATA_IN, uniques }, { ...crown, picks: { eye: 'gone' } })).toBeNull();
    // A unique without implicits in its definition, and one without a definition: the base's.
    expect(itemInstanceInput({ ...DATA_IN, uniques: [{ unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [] }] }, hat({ rarity: 'unique', unique: 'Crown of Eyes' }))?.implicits).toEqual([]);
    expect(itemInstanceInput(DATA_IN, crown)?.implicits).toEqual(['HatLife', { id: 'HatMana', values: [7] }]);
  });

  it("gives the skills a unique's definition names as its granted skills, with gem-extractor's gems to name them", () => {
    const uniques: UniqueDefinition[] = [
      {
        unique: 'Crown of Eyes',
        base: 'Iron Hat',
        implicits: [{ skill: 'SkillGemManaDrain' }],
        explicits: [{ skill: 'SkillGemGaze', when: { eye: ['open'] } }],
        choices: [{ id: 'eye', label: 'Eye', options: [{ id: 'shut', label: 'Shut' }, { id: 'open', label: 'Open' }] }],
      },
    ];
    const gems = { SkillGemManaDrain: { name: 'Mana Drain', icon: null, maxLevel: 20 } };
    const crown = hat({ rarity: 'unique', unique: 'Crown of Eyes' });
    const input = itemInstanceInput({ ...DATA_IN, uniques, gems }, crown)!;

    // A skill line is no mod and no text.
    expect(input).toMatchObject({ implicits: [], explicits: [], grantedSkills: [{ gem: 'SkillGemManaDrain' }], gems });
    expect(buildTooltip(input, DATA).sections.flat().map(text)).toContain('Grants Skill: Level (1-20) Mana Drain');
    expect(itemInstanceInput({ ...DATA_IN, uniques }, { ...crown, picks: { eye: 'open' } })?.grantedSkills).toEqual([{ gem: 'SkillGemManaDrain' }, { gem: 'SkillGemGaze' }]);
    // A definition that keeps its base's implicits keeps its base's skills too: the skill lines come beside them.
    const chaosBolt = { gem: 'SkillGemChaosBolt', name: 'Chaos Bolt', icon: null, maxLevel: 20 };
    const withSkill = { ...DATA_IN, items: { ...DATA_IN.items, 'Iron Hat': base({ implicits: ['HatLife'], grantedSkills: [chaosBolt] }) } };
    const keeps: UniqueDefinition[] = [{ unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [{ skill: 'SkillGemManaDrain' }] }];

    expect(itemInstanceInput({ ...withSkill, uniques: keeps }, crown)?.grantedSkills).toEqual([{ gem: 'SkillGemChaosBolt' }, { gem: 'SkillGemManaDrain' }]);
    // Its own implicits, its own skills alone.
    expect(itemInstanceInput({ ...withSkill, uniques: [{ ...keeps[0]!, implicits: [] }] }, crown)?.grantedSkills).toEqual([{ gem: 'SkillGemManaDrain' }]);
    // None named: the base's, as without a definition; no gems in the data, none in the input.
    expect(itemInstanceInput({ ...DATA_IN, uniques: [{ unique: 'Crown of Eyes', base: 'Iron Hat', explicits: [] }] }, crown)).not.toHaveProperty('grantedSkills');
    expect(itemInstanceInput(DATA_IN, crown)).not.toHaveProperty('gems');
  });
});
