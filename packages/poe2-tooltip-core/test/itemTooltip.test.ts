import { inUnit } from '@poe2-toolkit/ggpk/stat-descriptions';
import { describe, expect, it } from 'vitest';

import EXAMPLES from '../examples/raised-values.json' with { type: 'json' };

import { TOOLTIP_COLOURS, buildTooltip, itemModIncreases, itemProperties, rolledValues } from '../src/index.js';
import type { ItemTooltipInput, Line, RaisedRoll, Tooltip, TooltipData, TooltipMod, TooltipModRaise } from '../src/index.js';
import { itemMods } from '../src/itemMods.js';
import type { ModsInput } from '../src/itemMods.js';
import { augment, DATA, DESCRIPTIONS, item, mod, RUNE_DESCRIPTIONS, sockets, byIds } from './fixture.js';
import type { ItemEntriesInput } from './fixture.js';

const text = (line: Line): string => line.map((span) => span.text).join('');
const lines = (tooltip: Tooltip): string[][] => tooltip.sections.map((section) => section.map(text));

const MODS: Record<string, TooltipMod> = {
  Life: mod([['base_maximum_life', 10, 20]], { name: 'Hale', level: 50 }),
  LifeAgain: mod([['base_maximum_life', 30, 40]], { generationType: 'Suffix', level: 10 }),
  Phys: mod([['local_physical_damage_+%', 40, 49]], { name: 'Heavy' }),
  Fire: mod([['local_minimum_added_fire_damage', 1, 2], ['local_maximum_added_fire_damage', 4, 5]], { name: 'of Embers', generationType: 'Suffix' }),
  Speed: mod([['local_attack_speed_+%', 5, 7]], { generationType: 'Suffix' }),
  FixedLife: mod([['base_maximum_life', 7, 7]], { generationType: 'Unique', statsMarkup: ['+7 to maximum Life'] }),
  ColdSplit: mod([['local_weapon_implicit_hidden_%_base_damage_is_cold', 50, 50]], { generationType: 'Unique' }),
};

const header = (kind: string) => ({ left: `${kind}-left`, middle: `${kind}-middle`, right: `${kind}-right` });

const build = (input: Partial<ItemEntriesInput> & Pick<ItemEntriesInput, 'item'>): Tooltip =>
  buildTooltip(byIds({ kind: 'item', name: 'Base', mods: MODS, descriptions: DESCRIPTIONS, ...input }), DATA);

/** The properties of a test item with these mods, each rolled at the values given. */
const properties = (input: Partial<ItemEntriesInput> & Pick<ItemEntriesInput, 'item'>, rolled: Record<string, number[]> = {}) =>
  itemProperties(byIds({ mods: MODS, explicits: Object.entries(rolled).map(([id, values]) => ({ id, values })), ...input }));

const SWORD = item({ weapon: { damageMin: 10, damageMax: 20, critical: 500, attackTime: 800, reloadTime: 0 }, classLabel: 'Sword', classLabelMarkup: '[Sword]' });

describe('an item tooltip', () => {
  it('draws a base in the normal frame: its name, class line, and implicits at their range', () => {
    const tooltip = build({ item: item({ classLabel: 'Ring', implicits: ['Life'] }) });

    expect(tooltip).toMatchObject({ frame: 'item', header: DATA.frames.Normal!.header, separator: 'normal-sep', align: 'center', anointment: [] });
    expect(text(tooltip.title)).toBe('Base');
    expect(tooltip.title[0]!.colour).toBe('#c8c8c8');
    expect(tooltip).not.toHaveProperty('subtitle');
    // Its implicit's level raises the one it requires.
    expect(lines(tooltip)).toEqual([['Ring', 'Requires: Level 40'], ['base_maximum_life (10-20)']]);
  });

  it('sets what it requires apart from its rows, not from the class line alone', () => {
    const ring = item({ classLabel: 'Ring', dropLevel: 40 });

    for (const advanced of [false, true]) {
      expect(build({ item: ring, itemLevel: 56, advanced }).sections).toHaveLength(1);
      expect(lines(build({ item: ring, quality: 20, itemLevel: 56, advanced }))[1]).toEqual(['Requires: Level 40']);
    }

    // No class line: a row stands above it, or nothing does.
    expect(lines(build({ item: item({ dropLevel: 40 }), quality: 20 }))).toEqual([['Quality: +20%'], ['Requires: Level 40']]);
    expect(lines(build({ item: item({ dropLevel: 40 }) }))).toEqual([['Requires: Level 40']]);
  });

  it('frames a runeforged base in the runic frame of its rarity, where the data has it', () => {
    const runeforged = item({ tags: ['gloves', 'runeforged'] });
    const runic = { ...DATA.frames.Rare!, header: header('runic-rare-single'), headerDouble: header('runic-rare') };
    const withRunic = { ...DATA, frames: { ...DATA.frames, RunicRare: runic } };

    expect(buildTooltip(byIds({ kind: 'item', name: 'Base', item: runeforged, mods: MODS, rarity: 'rare', title: 'Armageddon Talons' }), withRunic).header).toEqual(runic.headerDouble);
    // Tooltip data from before the runic frames: the rarity's own.
    expect(build({ item: runeforged, rarity: 'rare', title: 'Armageddon Talons' }).header).toEqual(DATA.frames.Rare!.headerDouble);
  });

  it("raises the level requirement by every mod's level: a prefix's, an implicit's, a unique's and an enchantment's", () => {
    const level = (input: Partial<ItemEntriesInput>): number => properties({ item: item(), ...input }).requirements.level;

    expect(level({ explicits: ['Life'] })).toBe(40);
    expect(level({ explicits: ['LifeAgain'] })).toBe(8);
    expect(level({ implicits: ['Life'] })).toBe(40);

    const mods = { ...MODS, High: mod([['base_maximum_life', 1, 2]], { generationType: 'Unique', level: 71 }) };

    expect(level({ mods, explicits: ['High'] })).toBe(56);
    expect(level({ mods, enchants: ['High'] })).toBe(56);
  });

  it('keeps the link of a class line, and shows none for a class without one', () => {
    expect(build({ item: SWORD }).sections[0]![0]).toEqual([{ text: 'Sword', colour: 'default' }]);
    expect(lines(build({ item: item() }))).toEqual([]);
  });

  it("frames a unique by its own rarity, with its flavour text, and its name over its base when given by its base", () => {
    const unique = item({ rarity: 'unique', flavourText: ['Old words.', 'Older still.'] });
    const alone = build({ item: unique });
    const based = build({ name: 'Rawhide Belt', item: item({ classLabel: 'Belt' }), rarity: 'unique', title: "Meginord's Girdle", flavourText: ['Kaom.'] });

    expect(alone.header).toBe(DATA.frames.Unique!.header);
    expect(lines(alone)).toEqual([['Old words.', 'Older still.']]);
    expect(alone.sections[0]![0]).toEqual([{ text: 'Old words.', colour: 'unique', italic: true }]);
    expect(based.header).toBe(DATA.frames.Unique!.headerDouble);
    expect([text(based.title), text(based.subtitle!)]).toEqual(["Meginord's Girdle", 'Rawhide Belt']);
    expect(lines(based)).toEqual([['Belt'], ['Kaom.']]);
    expect(lines(build({ item: unique, flavourText: null }))).toEqual([]);
  });

  it("names a rare over its base in the two-line header, and a rare without a name by its base", () => {
    const rare = build({ item: item(), rarity: 'rare', title: 'Doom Visage' });

    expect(rare.header).toBe(DATA.frames.Rare!.headerDouble);
    expect([text(rare.title), text(rare.subtitle!)]).toEqual(['Doom Visage', 'Base']);
    expect(rare.subtitle![0]!.colour).toBe('#ffe157');
    expect(build({ item: item(), rarity: 'rare' })).toMatchObject({ header: DATA.frames.Rare!.header, title: [{ text: 'Base' }] });
  });

  it('names a magic item from its affixes, or by the name it is given', () => {
    expect(text(build({ item: item(), rarity: 'magic', explicits: ['Life', 'Fire', 'LifeAgain'] }).title)).toBe('Hale Base of Embers');
    expect(text(build({ item: item(), rarity: 'magic', title: 'Odd Base' }).title)).toBe('Odd Base');
    expect(text(build({ item: item(), title: 'Shown' }).title)).toBe('Shown');
  });

  it('sums the rolled mods by stat and writes them through the stat descriptions, ranges among them in the same order', () => {
    const tooltip = build({
      item: item(),
      explicits: [{ id: 'Speed', values: [6] }, { id: 'Life', values: [15] }, 'Phys', { id: 'LifeAgain', values: [35] }],
    });

    // Description order: life, then physical damage, then attack speed in the file; a range takes its place by its stat.
    expect(lines(tooltip).at(-1)).toEqual(['+50 to maximum Life', 'local_physical_damage_+% (40-49)', '6% increased Attack Speed']);
    expect(tooltip.sections.at(-1)![0]![0]!.colour).toBe('magic');
  });

  it("puts the lines of one mod without values in the game's order, in both views", () => {
    // Its stats, and so its own lines, are the other way round.
    const mods = { Both: mod([['local_physical_damage_+%', 40, 49], ['base_maximum_life', 10, 20]], { stats: ['(40-49)% increased Physical Damage', '+(10-20) to maximum Life'] }) };
    const shown = (advanced: boolean) => build({ item: item(), mods, explicits: ['Both'], advanced }).sections.at(-1)!.map((line) => text(line.filter((span) => span.edge === undefined)));

    expect(shown(false)).toEqual(shown(true));
    expect(shown(true)[0]).toMatch(/maximum Life/);
  });

  it('shows a mod with a stat the descriptions do not know by its own line, in both views, rather than dropping it', () => {
    const mods = { ...MODS, Odd: mod([['unknown_stat', 1, 2]], { statsMarkup: ['Odd (1-2)'] }) };
    const input = { item: item(), mods, explicits: [{ id: 'Odd', values: [2] }, { id: 'Life', values: [15] }] };

    expect(lines(build(input)).at(-1)).toEqual(['+15 to maximum Life', 'Odd (1-2)']);
    expect(lines(build({ ...input, advanced: true })).at(-1)).toEqual(['PrefixOdd (1-2)', '+15(10-20) to maximum Life']);
  });

  it("puts a range the descriptions do not know, or a mod with no rolls, last, in the order given", () => {
    const mods = { ...MODS, Odd: mod([['unknown_stat', 1, 2]]), Text: mod([], { stats: ['Has a strange glow'] }) };
    const tooltip = build({ item: item(), mods, explicits: ['Text', 'Odd', 'Phys', { id: 'Life', values: [15] }] });

    expect(lines(tooltip).at(-1)).toEqual(['+15 to maximum Life', 'local_physical_damage_+% (40-49)', 'Has a strange glow', 'unknown_stat (1-2)']);
  });

  it('writes the implicits apart from the explicits, a fixed one at its value', () => {
    const tooltip = build({ item: item(), implicits: ['FixedLife'], explicits: [{ id: 'Life', values: [10] }] });

    expect(lines(tooltip)).toEqual([['Requires: Level 40'], ['+7 to maximum Life'], ['+10 to maximum Life']]);
  });

  it("writes a fixed mod's own line without the descriptions, and refuses rolled values it cannot write", () => {
    const input = byIds({ item: item(), mods: MODS });

    expect(buildTooltip({ ...input, implicits: ['FixedLife'] }, DATA).sections.map((section) => section.map(text))).toEqual([['+7 to maximum Life']]);
    expect(buildTooltip({ ...input, implicits: [] }, DATA).sections).toEqual([]);
    expect(() => buildTooltip({ ...input, explicits: [{ id: 'Life', values: [12] }] }, DATA)).toThrow(
      'mod "Life" has values, and the input has no descriptions to render them',
    );
  });

  it('shows the socketed augments and "Corrupted" in their places', () => {
    const rune = augment({
      effects: ['Helmet: +1 to Life', 'Boots: +2 to Life', 'Plain line'],
      effectsMarkup: ['Helmets: +1 to Life', 'Boots: +2 to Life', 'Plain line'],
      bonded: ['Helmet: +3 to Mana'],
      bondedMarkup: ['Helmets: +3 to Mana'],
    });
    const tooltip = build({
      item: item(),
      ...sockets([{ augment: rune, bonded: true }, { augment: rune }]),
      augmentSlots: ['Helmets'],
      explicits: [{ id: 'Life', values: [10] }],
      corrupted: true,
    });

    // An augment without stats (an older rune-extractor): its own lines, each without its slot.
    expect(lines(tooltip)).toEqual([
      ['Requires: Level 40'],
      ['+1 to Life', 'Plain line', 'Bonded: +3 to Mana', '+1 to Life', 'Plain line'],
      ['+10 to maximum Life'],
      ['Corrupted'],
    ]);
    expect(tooltip.sections[1]![0]![0]!.colour).toBe('enchanted');
    expect(tooltip.sections[3]![0]).toEqual([{ text: 'Corrupted', colour: 'corrupted' }]);
    // Without the item's slots, each line with its slot.
    expect(lines(build({ item: item(), ...sockets([{ augment: rune }]) }))).toEqual([['Helmets: +1 to Life', 'Boots: +2 to Life', 'Plain line']]);
  });

  it('shows "Sanctified" under the mods, as "Corrupted", in the colour the game draws it in', () => {
    const tooltip = build({ item: item(), explicits: [{ id: 'Life', values: [10] }], sanctified: true });

    expect(lines(tooltip).at(-1)).toEqual(['Sanctified']);
    expect(tooltip.sections.at(-1)![0]!.map(({ text, colour }) => [text, colour])).toEqual([['Sanctified', 'fractured']]);
  });

  it("ends a jewel's tooltip in how it is used, as the game shows it", () => {
    const tooltip = build({ item: item({ itemClass: 'Jewel' }), explicits: [{ id: 'Life', values: [10] }] });

    expect(lines(tooltip).at(-1)).toEqual(['Place into an allocated Jewel Socket on the Passive Skill Tree.']);
    // No requirement, as the game shows a jewel's, whatever its level.
    expect(lines(build({ item: item({ itemClass: 'Jewel', dropLevel: 20 }) })).flat()).not.toContain('Requires: Level 20');
    expect(lines(build({ item: item({ dropLevel: 20 }) })).flat()).toContain('Requires: Level 20');
    expect(tooltip.sections.at(-1)![0]![0]).toMatchObject({ colour: 'default', italic: true });
  });

  it("gives Tabula Rasa's stat no requirement and no energy shield, its base's though it has", () => {
    const mods = { ...MODS, Tabula: mod([['local_unique_tabula_rasa_no_requirement_or_energy_shield', 1, 1]]) };
    const garment = item({ dropLevel: 20, req: { str: 0, dex: 0, int: 30 }, armour: { armour: 0, evasion: 0, energyShield: 40, ward: 0, block: 0 } });
    const properties = itemProperties(byIds({ item: garment, mods, explicits: ['Tabula'] }));

    expect([properties.energyShield, properties.requirements]).toEqual([null, { level: 0, str: 0, dex: 0, int: 0 }]);
    expect(itemProperties(byIds({ item: garment, mods })).energyShield).toEqual({ value: 40, modified: false });
  });

  it("sums the socketed augments' stats by stat and writes them without their slot, as the game does", () => {
    const rune = augment({
      effects: ['Armour: +10% to Fire Resistance', 'Martial Weapon: +5 to maximum Life'],
      effectStats: [
        { slot: 'Armour', stats: [{ stat: 'base_fire_damage_resistance_%', value: 10 }] },
        { slot: 'Martial Weapon', stats: [{ stat: 'base_maximum_life', value: 5 }] },
      ],
      bondedStats: [{ slot: 'Armour', stats: [{ stat: 'base_maximum_mana', value: 7 }] }],
    });
    const descriptions = [DESCRIPTIONS, RUNE_DESCRIPTIONS];

    expect(lines(build({ item: item(), descriptions, augmentSlots: ['Armour'], ...sockets([{ augment: rune }, { augment: rune, bonded: true }]) }))).toEqual([
      ['+20% to Fire Resistance', 'Bonded: +7 to maximum Mana'],
    ]);
    // In the file's order across both sets: life (10) before fire resistance (15).
    expect(lines(build({ item: item(), descriptions, augmentSlots: ['Armour', 'Martial Weapon'], ...sockets([{ augment: rune }]) }))).toEqual([
      ['+5 to maximum Life', '+10% to Fire Resistance'],
    ]);
    // An augment's own slots over the item's: gear the item takes this one as and no other.
    expect(lines(build({ item: item(), descriptions, augmentSlots: ['Armour', 'Martial Weapon'], ...sockets([{ augment: rune, slots: ['Martial Weapon'] }, { augment: rune, slots: ['Armour'] }]) }))).toEqual([
      ['+5 to maximum Life', '+10% to Fire Resistance'],
    ]);
    // Without the item's slots nothing says which lines it takes: each with its slot, and none applied to the item.
    expect(lines(build({ item: item(), descriptions, ...sockets([{ augment: rune }]) }))).toEqual([
      ['Armour: +10% to Fire Resistance', 'Martial Weapon: +5 to maximum Life'],
    ]);
  });

  it("raises each augment by the item's mods that raise its effect, the bonded lines and the properties too", () => {
    const core = augment({
      effectStat: 'local_soul_core_effect_+%',
      effectStats: [{ slot: 'Armour', stats: [{ stat: 'base_fire_damage_resistance_%', value: 10 }] }],
      bondedStats: [{ slot: 'Armour', stats: [{ stat: 'base_maximum_mana', value: 7 }] }],
    });
    const mods = { ...MODS, Cores: mod([['local_soul_core_effect_+%', 10, 20]], { stats: [] }), Runes: mod([['local_rune_effect_+%', 100, 100]], { stats: [] }) };
    const shield = { ...core, effectStats: [{ slot: 'Armour', stats: [{ stat: 'local_energy_shield', value: 10 }] }] };
    const six = (one: typeof core) => Array.from({ length: 6 }, () => ({ augment: one, bonded: true }));
    const input = (id: string, value: number, one = core) => ({ item: item({ armour: { armour: 0, evasion: 0, energyShield: 40, ward: 0, block: 0 } }), mods, explicits: [{ id, values: [value] }], augmentSlots: ['Armour'], ...sockets(six(one)) });
    const text = (id: string, value: number) => lines(build({ ...input(id, value), descriptions: [DESCRIPTIONS, RUNE_DESCRIPTIONS] })).flat();

    // Six of 11.6 are 66 in the game (Atziri's Splendour, 1.0.1.2.2), and of 8.12 are 48.
    expect(text('Cores', 16)).toEqual(expect.arrayContaining(['+66% to Fire Resistance', 'Bonded: +48 to maximum Mana']));
    expect(itemProperties(byIds(input('Cores', 16, shield))).energyShield?.value).toBe(106);
    // What raises another kind does not.
    expect(text('Runes', 100)).toContain('+60% to Fire Resistance');
    expect(itemProperties(byIds(input('Runes', 100, shield))).energyShield?.value).toBe(100);
  });

  it("falls back on an augment's own lines where its stats cannot be written", () => {
    const rune = augment({
      effects: ['Armour: +10% to Fire Resistance'],
      effectStats: [{ slot: 'Armour', stats: [{ stat: 'base_fire_damage_resistance_%', value: 10 }] }],
      bondedStats: [],
    });

    // The mods' descriptions alone lack the rune's stat; no descriptions at all write nothing.
    expect(lines(build({ item: item(), augmentSlots: ['Armour'], ...sockets([{ augment: rune }]) }))).toEqual([['+10% to Fire Resistance']]);
    expect(lines(buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: {}, augmentSlots: ['Armour'], ...sockets([{ augment: rune }]) }), DATA))).toEqual([
      ['+10% to Fire Resistance'],
    ]);
  });

  it('shows the skill the base grants above its implicits, its icon before it, at the level given or over its range', () => {
    const minion = { gem: 'SkillGemSkeletalWarriorWeaponSkill', name: 'Skeletal Warrior Minion', icon: 'Art/Skeleton.dds', maxLevel: 20 };
    const sceptre = item({ grantedSkills: [minion], implicits: ['FixedLife'] });

    // The icon is an image run before a space: the line reads with the space first.
    expect(lines(build({ item: sceptre }))).toEqual([[' Grants Skill: Level (1-20) Skeletal Warrior Minion', '+7 to maximum Life']]);
    const line = build({ item: sceptre, grantedSkills: [{ gem: minion.gem, level: 5 }] }).sections[0]![0]!;

    expect(line).toEqual([
      { text: '', colour: 'magic', image: 'Art/Skeleton.dds' },
      { text: ' ', colour: 'magic' },
      { text: 'Grants Skill: ', colour: 'magic' },
      // The skill links its gem, at the item's level: the game shows the gem's tooltip on it.
      { text: 'Level 5 Skeletal Warrior Minion', colour: 'magic', underline: true, gem: { key: minion.gem, level: 5 } },
    ]);
    // No icon: the text alone.
    expect(build({ item: item({ grantedSkills: [{ ...minion, icon: null }] }), grantedSkills: [{ gem: minion.gem, level: 1 }] }).sections[0]![0]![0]!.text).toBe('Grants Skill: ');
  });

  it("shows the item's highest level of the skill as the game words it, after the socketed augments", () => {
    const wand = item({ grantedSkills: [{ gem: 'SkillGemChaosbolt', name: 'Chaos Bolt', icon: null, maxLevel: 20 }] });
    const rune = augment({ effects: ['+1 to Life'] });

    expect(lines(build({ item: wand, grantedSkills: [{ gem: 'SkillGemChaosbolt', level: 12, maxLevel: 17 }], ...sockets([{ augment: rune }]) }))).toEqual([
      ['+1 to Life'],
      ['Grants Skill: Level 12 Chaos Bolt (Max Level 17)'],
    ]);
    expect(build({ item: wand, grantedSkills: [{ gem: 'SkillGemChaosbolt', maxLevel: 17 }] }).sections[0]![0]!.at(-1)).toEqual({
      text: 'Level (1-20) Chaos Bolt (Max Level 17)',
      colour: 'magic',
      underline: true,
      // No level: the gem over its levels.
      gem: { key: 'SkillGemChaosbolt' },
    });
  });

  it("shows the skills the caller gives in place of the base's: a unique's, by its gem, whether the base has it or not", () => {
    const sceptre = item({ grantedSkills: [{ gem: 'SkillGemPurityOfFire', name: 'Purity of Fire', icon: 'Art/Fire.dds', maxLevel: 20 }] });

    expect(lines(build({ item: sceptre, grantedSkills: [] }))).toEqual([]);
    const other = build({ item: sceptre, gems: { SkillGemOther: { name: 'Other', icon: null, maxLevel: 20 } }, grantedSkills: [{ gem: 'SkillGemOther', level: 3 }] });

    expect(lines(other)).toEqual([['Grants Skill: Level 3 Other']]);
    expect(other.sections[0]!.flat().flatMap((span) => (span.gem ? [span.gem] : []))).toEqual([{ key: 'SkillGemOther', level: 3 }]);
  });

  it("shows one of a base's several skills only when the caller names it", () => {
    const several = item({
      grantedSkills: [
        { gem: 'SkillGemArcticArmour', name: 'Arctic Armour', icon: null, maxLevel: 20 },
        { gem: 'SkillGemHeraldOfAsh', name: 'Herald of Ash', icon: null, maxLevel: 20 },
      ],
    });

    expect(lines(build({ item: several }))).toEqual([]);
    expect(lines(build({ item: several, grantedSkills: [{ gem: 'SkillGemHeraldOfAsh', level: 18 }] }))).toEqual([['Grants Skill: Level 18 Herald of Ash']]);
    expect(lines(build({ item: several, grantedSkills: [{ gem: 'SkillGemNone' }] }))).toEqual([]);
  });

  it("names a skill of the base's implicits without a level, beside its one inherent skill", () => {
    const shield = item({ grantedSkills: [{ gem: 'SkillGemShieldBlock', name: 'Raise Shield', icon: null, maxLevel: 20, source: 'implicit', offHandOnly: false }] });
    const trap = item({
      grantedSkills: [
        { gem: 'SkillGemUrnTrap', name: 'Urn Trap', icon: null, maxLevel: 20, source: 'inherent' },
        { gem: 'SkillGemShrapnelTrap', name: 'Shrapnel Trap', icon: null, maxLevel: 20, source: 'implicit' },
      ],
    });
    const several = item({
      grantedSkills: [
        { gem: 'SkillGemArcticArmour', name: 'Arctic Armour', icon: null, maxLevel: 20 },
        { gem: 'SkillGemHeraldOfAsh', name: 'Herald of Ash', icon: null, maxLevel: 20 },
        { gem: 'SkillGemShieldBlock', name: 'Raise Shield', icon: null, maxLevel: 20, source: 'implicit' },
      ],
    });

    expect(lines(build({ item: shield }))).toEqual([['Grants Skill: Raise Shield']]);
    // A one hand sword's Parry, granted only in the off hand: the game's tooltip shows no line, unless the caller asks.
    const sword = item({ grantedSkills: [{ gem: 'SkillGemParrySword', name: 'Parry', icon: null, maxLevel: 20, source: 'implicit', offHandOnly: true }] });
    expect(lines(build({ item: sword }))).toEqual([]);
    expect(lines(build({ item: sword, grantedSkills: [{ gem: 'SkillGemParrySword' }] }))).toEqual([['Grants Skill: Parry']]);
    expect(lines(build({ item: trap }))).toEqual([['Grants Skill: Level (1-20) Urn Trap', 'Grants Skill: Shrapnel Trap']]);
    expect(lines(build({ item: several }))).toEqual([['Grants Skill: Raise Shield']]);
    expect(lines(build({ item: shield, grantedSkills: [{ gem: 'SkillGemShieldBlock', level: 3 }] }))).toEqual([['Grants Skill: Level 3 Raise Shield']]);
  });

  it("shows the skills of the item's mods after its base's, over their range, each once, as given where the caller names them", () => {
    const herald = { gem: 'UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: 'Art/Herald.dds', maxLevel: 20 };
    const block = { gem: 'SkillGemCastOnBlock', name: 'Cast on Block', icon: null, maxLevel: 20 };
    // Most write no line of their own; one with a line keeps it.
    const mods = {
      ...MODS,
      GrantsHerald: mod([], { stats: [], generationType: 'Unique', grantedSkills: [herald] }),
      GrantsBlock: mod([['base_maximum_life', 5, 5]], { generationType: 'Unique', grantedSkills: [block, herald] }),
    };
    const wand = item({ grantedSkills: [{ gem: 'SkillGemChaosbolt', name: 'Chaos Bolt', icon: null, maxLevel: 20 }] });
    const tooltip = build({ item: wand, mods, implicits: ['GrantsHerald'], explicits: ['GrantsBlock'] });

    expect(lines(tooltip)).toEqual([
      ['Grants Skill: Level (1-20) Chaos Bolt', ' Grants Skill: Level (1-20) Herald of Ash', 'Grants Skill: Level (1-20) Cast on Block'],
      ['+5 to maximum Life'],
    ]);
    // Its icon, and its gem linked.
    expect(tooltip.sections[0]![1]!.filter((span) => span.image || span.gem).map(({ image, gem }) => image ?? gem)).toEqual(['Art/Herald.dds', { key: herald.gem }]);
    // Named by the caller: once, as given.
    expect(lines(build({ item: wand, mods, implicits: ['GrantsHerald'], grantedSkills: [{ gem: herald.gem, level: 7 }] }))).toEqual([
      [' Grants Skill: Level 7 Herald of Ash'],
    ]);
  });

  it("shows the skill above and the mod's own line among the mods where a mod writes it itself", () => {
    const unleash = { gem: 'SkillGemUnleash', name: 'Unleash', icon: null, maxLevel: 20 };
    const mods = { ...MODS, Conqueror: mod([], { stats: ['Grants Skill: Unleash'], generationType: 'Suffix', grantedSkills: [unleash] }) };

    expect(lines(build({ item: item(), mods, explicits: ['Conqueror'] }))).toEqual([['Grants Skill: Level (1-20) Unleash'], ['Grants Skill: Unleash']]);
  });

  it("names a skill neither the base nor a mod grants by gem-extractor's gems, over its range", () => {
    const gems = { SkillGemManaDrain: { name: 'Mana Drain', icon: 'Art/ManaDrain.dds', maxLevel: 20 } };
    const wand = item({ grantedSkills: [{ gem: 'SkillGemGalvanicField', name: 'Galvanic Field', icon: null, maxLevel: 20 }] });

    expect(lines(build({ item: wand, gems, grantedSkills: [{ gem: 'SkillGemManaDrain' }] }))).toEqual([[' Grants Skill: Level (1-20) Mana Drain']]);
    // Named by its skill, not its gem, where gem-extractor tells them apart.
    const requiem = { SkillGemCrossbowRequiem: { name: 'Requiem', skillName: 'Compose Requiem', icon: null, maxLevel: 20 } };

    expect(lines(build({ item: wand, gems: requiem, grantedSkills: [{ gem: 'SkillGemCrossbowRequiem' }] }))).toEqual([['Grants Skill: Level (1-20) Compose Requiem']]);
    expect(lines(build({ item: wand, gems: { G: { ...requiem.SkillGemCrossbowRequiem, skillName: null } }, grantedSkills: [{ gem: 'G' }] }))).toEqual([
      ['Grants Skill: Level (1-20) Requiem'],
    ]);
    // Own keys only; a gem the data lacks shows nothing without a name.
    expect(lines(build({ item: wand, gems, grantedSkills: [{ gem: 'constructor' }, { gem: 'SkillGemNone' }] }))).toEqual([]);
  });

  it('shows a mod with no rolls by its own text', () => {
    const textOnly = mod([], { stats: ['Has a strange glow'], generationType: 'Unique' });

    expect(lines(buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: { textOnly }, descriptions: DESCRIPTIONS, explicits: ['textOnly'] }), DATA)))
      .toEqual([['Has a strange glow']]);
  });

  it('draws the weapon rows: damage by type, critical hit chance, attack rate, reload time', () => {
    const crossbow = item({
      weapon: { damageMin: 10, damageMax: 20, critical: 500, attackTime: 625, reloadTime: 850 },
      implicits: [],
    });
    const tooltip = build({
      item: crossbow,
      quality: 20,
      implicits: [{ id: 'Fire', values: [2, 5] }],
      explicits: [{ id: 'Phys', values: [40] }, { id: 'Speed', values: [7] }],
    });
    const rows = tooltip.sections[0]!;

    expect(rows.map(text)).toEqual([
      'Quality: +20%',
      'Physical Damage: 17-34',
      'Fire Damage: 2-5',
      'Critical Hit Chance: 5.00%',
      'Attacks per Second: 1.71',
      'Reload Time: 0.79',
    ]);
    expect(rows[0]!.at(-1)).toEqual({ text: '+20%', colour: 'augmented' });
    expect(rows[1]!.at(-1)).toEqual({ text: '17-34', colour: 'augmented' });
    expect(rows[2]!.at(-1)).toEqual({ text: '2-5', colour: 'fire' });
    expect(rows[3]!.at(-1)).toEqual({ text: '5.00%', colour: 'valuedefault' });
  });

  it('draws a row per element and chaos damage, each in its colour', () => {
    const tooltip = build({ item: SWORD, explicits: [] });
    const elemental = itemProperties(byIds({ item: SWORD, mods: MODS }));

    expect(elemental.elemental).toEqual([]);
    const both = buildTooltip(byIds({
      kind: 'item',
      name: 'Base',
      item: SWORD,
      mods: {
        Both: mod([
          ['local_minimum_added_cold_damage', 3, 3], ['local_maximum_added_cold_damage', 6, 6],
          ['local_minimum_added_lightning_damage', 1, 1], ['local_maximum_added_lightning_damage', 9, 9],
          ['local_minimum_added_chaos_damage', 2, 2], ['local_maximum_added_chaos_damage', 4, 4],
        ]),
      },
      implicits: ['Both'],
    }), DATA);
    const rows = both.sections[0]!;

    expect(tooltip.sections[0]!.map(text)).toContain('Physical Damage: 10-20');
    expect(rows.map(text)).toEqual(expect.arrayContaining(['Cold Damage: 3-6', 'Lightning Damage: 1-9']));
    expect(rows.find((row) => text(row).startsWith('Cold'))!.at(-1)).toEqual({ text: '3-6', colour: 'cold' });
    expect(rows.find((row) => text(row).startsWith('Lightning'))!.at(-1)).toEqual({ text: '1-9', colour: 'lightning' });
    expect(rows.find((row) => text(row).startsWith('Chaos'))!.at(-1)).toEqual({ text: '2-4', colour: 'chaos' });
  });

  it('draws the armour rows and the spirit, each only when the item has it', () => {
    const shield = item({ armour: { armour: 100, evasion: 50, energyShield: 20, ward: 10, block: 25 }, spirit: 30 });

    expect(build({ item: shield, quality: 10 }).sections[0]!.map(text)).toEqual([
      'Quality: +10%', 'Block chance: 25%', 'Armour: 110', 'Evasion Rating: 55', 'Energy Shield: 22', 'Runic Ward: 11', 'Spirit: 30',
    ]);
  });

  it('throws for a rarity the data has no frame for, as tooltip data from before item tooltips', () => {
    expect(() => buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: {} }), { ...DATA, frames: { Currency: DATA.frames.Currency! } })).toThrow(
      'no item frame "Normal"',
    );
    expect(() => buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: {} }), { ...DATA, frames: undefined! })).toThrow('no item frame');
  });
});

describe('enchantments', () => {
  const enchants: Record<string, TooltipMod> = {
    ...MODS,
    Corruption: mod([['base_maximum_life', 20, 30]], { generationType: 'Corrupted' }),
    CorruptionPhys: mod([['local_physical_damage_+%', 15, 25]], { generationType: 'Corrupted' }),
    GrantedPassive: mod([['mod_granted_passive_hash', 0, 0]], { generationType: 'Unique', stats: [] }),
  };
  const passives = { 57190: { name: 'Doomsayer' } };
  const amulet = { item: item({ classLabel: 'Amulet', dropLevel: 56 }), rarity: 'rare' as const, mods: enchants, passives, implicits: [{ id: 'Life', values: [15] }] };
  const instilled = { id: 'GrantedPassive', values: [57190] };

  it('shows them in a section of their own under the requirements, above the augments and the implicits', () => {
    const rune = { augment: augment({ effects: ['+5 to Strength'] }) };
    const tooltip = build({ ...amulet, rarity: 'unique', enchants: [{ id: 'Corruption', values: [28] }, instilled, { text: 'A line of the app' }], ...sockets([rune]) });

    expect(lines(tooltip)).toEqual([['Amulet', 'Requires: Level 56'], ['Allocates Doomsayer', '+28 to maximum Life', 'A line of the app'], ['+5 to Strength'], ['+15 to maximum Life']]);
    expect(tooltip.sections[1]!.flat().every((span) => span.colour === 'enchanted')).toBe(true);
    expect(tooltip.sections[1]![0]).toEqual([{ text: 'Allocates ', colour: 'enchanted' }, { text: 'Doomsayer', colour: 'enchanted', underline: true, passive: 57190 }]);
  });

  it('marks each with "E" in the advanced view, a corruption\'s with its range', () => {
    const tooltip = build({ ...amulet, rarity: 'unique', advanced: true, enchants: [instilled, { id: 'Corruption', values: [28] }, { text: 'A line of the app' }] });

    expect(lines(tooltip)[1]).toEqual(['EAllocates Doomsayer', 'E+28(20-30) to maximum Life', 'A line of the app']);
    expect(tooltip.sections[1]![1]!.map((span) => [span.edge, span.colour])).toEqual([['right', '#aaaaaa'], [undefined, 'enchanted']]);
  });

  it("applies them to the item's properties, as its other mods", () => {
    const sword = { item: SWORD, mods: enchants };

    expect(itemProperties(byIds({ ...sword, enchants: [{ id: 'CorruptionPhys', values: [20] }] })).physical).toEqual({ min: 12, max: 24, modified: true });
  });

  it('shows no line for a notable not named or not in the passives, and refuses one it cannot write', () => {
    expect(lines(build({ ...amulet, enchants: ['GrantedPassive'] }))[1]).toEqual(['+15 to maximum Life']);
    expect(lines(build({ ...amulet, enchants: [{ id: 'GrantedPassive', values: [1] }] }))[1]).toEqual(['+15 to maximum Life']);
    expect(() => buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: enchants, enchants: [instilled], descriptions: DESCRIPTIONS }), DATA)).toThrow('no passive 57190');
    expect(() => buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: enchants, enchants: [instilled], passives }), DATA)).toThrow('mod "GrantedPassive" has values');
    expect(() => build({ ...amulet, enchants: [instilled], descriptions: RUNE_DESCRIPTIONS })).toThrow('the descriptions have no line for it');
  });
});

describe('a mirrored item and a foil unique', () => {
  it('says "Mirrored" after "Corrupted"', () => {
    expect(lines(build({ item: item(), corrupted: true, mirrored: true }))).toEqual([['Corrupted'], ['Mirrored']]);
  });

  it('says "Twice Corrupted" in place of "Corrupted", its keyword alone linked', () => {
    const data = { ...DATA, keywords: { ...DATA.keywords, Corrupted: Object.values(DATA.keywords)[0]! } };
    const tooltip = buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: {}, corrupted: true, twiceCorrupted: true }), data);

    expect(tooltip.sections).toEqual([[[{ text: 'Twice ', colour: TOOLTIP_COLOURS.itemCorrupted }, { text: 'Corrupted', colour: TOOLTIP_COLOURS.itemCorrupted, keyword: 'Corrupted' }]]]);
  });

  it('says "Unmodifiable" alone on Fists of Stone, a corrupted pair too', () => {
    const { sections } = build({ item: item({ unmodifiable: true }), corrupted: true });

    expect(sections).toEqual([[[{ text: 'Unmodifiable', colour: TOOLTIP_COLOURS.itemUnmodifiable }]]]);
  });

  it('draws a foil unique in the foil frame', () => {
    const foil = { ...DATA.frames.Unique!, headerDouble: header('foil'), colour: '#82ad6a' };
    const tooltip = buildTooltip(byIds({ kind: 'item', name: 'Base', title: 'Svalinn', item: item(), mods: MODS, rarity: 'unique', foil: true }), { ...DATA, frames: { ...DATA.frames, Foil: foil } });

    expect(tooltip.header).toEqual(foil.headerDouble);
    expect(tooltip.title[0]!.colour).toBe('#82ad6a');
  });
});

describe('a kind of quality (a Catalyst)', () => {
  const life = { name: 'Quality (Life Modifiers)', tags: ['life'], implicits: true, explicits: true };
  const tagged: Record<string, TooltipMod> = {
    Life: mod([['base_maximum_life', 100, 200]], { tagIds: ['resource', 'life'] }),
    Fixed: mod([['base_maximum_life', 50, 50]], { generationType: 'Unique', tagIds: ['life'] }),
    Unscalable: { ...mod([['base_maximum_life', 100, 200]], { tagIds: ['life'] }), rolls: [{ stat: 'base_maximum_life', min: 100, max: 200, scalable: false }] },
    Phys: mod([['local_physical_damage_+%', 40, 49]], { tagIds: ['physical'] }),
  };
  const values = (input: Partial<ItemEntriesInput>) => {
    const { implicits, explicits } = itemMods({ item: item(), mods: tagged, quality: 4, qualityType: life, ...input });

    return [...implicits, ...explicits].map((entry) => entry.values);
  };

  it('raises the values of the mods it names, implicit and explicit, rounded down, and no other', () => {
    // As the game shows +162 to maximum Mana on an amulet of 4%.
    expect(values({ implicits: [{ id: 'Life', values: [110] }], explicits: [{ id: 'Life', values: [162] }, { id: 'Phys', values: [45] }] })).toEqual([[114], [168], [45]]);
    // Towards zero on both sides.
    expect(values({ explicits: [{ id: 'Life', values: [-162] }] })).toEqual([[-168]]);
    // A value the mod does not roll is raised too; a range not rolled and a value the game never scales stay.
    expect(values({ explicits: ['Fixed', 'Life', { id: 'Unscalable', values: [162] }] })).toEqual([[52], null, [162]]);
  });

  it('raises only where the kind says, and nothing without a quality or a kind', () => {
    const both = { implicits: [{ id: 'Life', values: [162] }], explicits: [{ id: 'Life', values: [162] }] };

    expect(values({ ...both, qualityType: { ...life, implicits: false } })).toEqual([[162], [168]]);
    expect(values({ ...both, qualityType: { ...life, explicits: false } })).toEqual([[168], [162]]);
    expect(values({ ...both, quality: 0 })).toEqual([[162], [162]]);
    expect(itemMods({ item: item(), mods: tagged, quality: 4, ...both }).explicits[0]!.values).toEqual([162]);
  });

  it('refuses mod data without the tags the kind is read by', () => {
    expect(() => values({ mods: { Old: mod([['base_maximum_life', 1, 2]]) }, explicits: [{ id: 'Old', values: [1] }] })).toThrow('mod "Old" has no tagIds');
  });

  it("names the quality's line by its kind, and shows the values raised, in the advanced view as rolled", () => {
    const ring = { item: item({ classLabel: 'Ring' }), rarity: 'rare' as const, mods: tagged, quality: 4, qualityType: life, explicits: [{ id: 'Life', values: [162] }] };

    expect(lines(build(ring))).toEqual([['Ring', 'Quality (Life Modifiers): +4%'], ['+168 to maximum Life']]);
    expect(lines(build({ ...ring, advanced: true })).at(-1)!.join()).toContain('+162(100-200) to maximum Life');
  });
});

describe("a mod that raises the item's other mods", () => {
  const percent = (raises: TooltipModRaise, min = 20, max = 30): TooltipMod => ({ ...mod([['effect_+%', min, max]], { tagIds: [] }), rolls: [{ stat: 'effect_+%', min, max, scalable: false, raises }] });
  const explicit = { implicits: false, explicits: true };
  const pool: Record<string, TooltipMod> = {
    Fire: mod([['fire', 36, 40]], { generationType: 'Suffix', tagIds: ['fire', 'resistance'] }),
    Life: mod([['base_maximum_life', 100, 200]], { generationType: 'Prefix', tagIds: ['life'] }),
    Resistance: percent({ tags: ['resistance'], ...explicit }),
    Prefixes: percent({ tags: [], ...explicit, generationType: 'Prefix' }),
    Suffixes: percent({ tags: [], ...explicit, generationType: 'Suffix' }),
    Implicits: percent({ tags: [], implicits: true, explicits: false }, 100, 100),
  };
  const fireQuality = { name: 'Quality (Fire Modifiers)', tags: ['fire'], implicits: true, explicits: true };
  const fire = { id: 'Fire', values: [36] };
  const life = { id: 'Life', values: [150] };
  const read = (input: Partial<ModsInput>) => {
    const whole = { item: item(), mods: pool, ...input };
    const { implicits, explicits } = itemMods(whole);

    return { implicits: implicits.map(({ values }) => values), explicits: explicits.map(({ values }) => values), by: itemModIncreases(byIds(whole)) };
  };

  it('raises the explicits of its tag, rounded down, and neither itself, the implicits nor the enchantments', () => {
    const shown = read({ implicits: [fire], explicits: [fire, life, { id: 'Resistance', values: [21] }] });

    expect(shown).toEqual({ implicits: [[36]], explicits: [[43], [150], [21]], by: { implicits: [0], explicits: [21, 0, 0] } });
    expect(itemMods({ item: item(), mods: pool, explicits: [{ id: 'Resistance', values: [21] }], enchants: [fire] }).enchants[0]!.values).toEqual([36]);
  });

  it("adds up with the item's kind of quality and with another such mod", () => {
    // Rune Whorl: 36 at 20% and 21% shows 50; one after the other would show 52.
    expect(read({ quality: 20, qualityType: fireQuality, explicits: [fire, { id: 'Resistance', values: [21] }] })).toMatchObject({ explicits: [[50], [21]], by: { explicits: [41, 0] } });
    expect(read({ explicits: [fire, { id: 'Resistance', values: [21] }, { id: 'Suffixes', values: [20] }] }).by.explicits[0]).toBe(41);
  });

  it('raises the prefixes or the suffixes alone, or the implicits', () => {
    expect(read({ explicits: [fire, life, { id: 'Prefixes', values: [20] }] }).explicits).toEqual([[36], [180], [20]]);
    expect(read({ explicits: [fire, life, { id: 'Suffixes', values: [20] }] }).explicits).toEqual([[43], [150], [20]]);
    // Fixed at 100, so given no value.
    expect(read({ implicits: [fire], explicits: [fire, 'Implicits'] })).toMatchObject({ implicits: [[72]], explicits: [[36], [100]] });
  });

  it('raises nothing while it has no value itself, nor a mod given none', () => {
    expect(read({ explicits: [fire, 'Resistance'] }).explicits).toEqual([[36], null]);
    expect(read({ explicits: ['Fire', { id: 'Resistance', values: [21] }] })).toMatchObject({ explicits: [null, [21]], by: { explicits: [0, 0] } });
  });

  it.each(EXAMPLES)('keeps to the example in the package: $name', ({ roll, percent, shown, rolled }) => {
    // The JSON's strings and booleans are wider than the types.
    const range = roll as RaisedRoll;
    const { min, max, scalable } = range;
    const mods = { ...pool, One: { ...mod([['one', 0, 0]], { tagIds: ['resistance'] }), rolls: [{ stat: 'one', min, max, ...(scalable === false && { scalable }) }] } };

    expect(rolledValues(range, shown, percent)).toEqual(rolled);

    for (const value of rolled) {
      const [raw] = read({ mods, explicits: [{ id: 'One', values: [value] }, { id: 'Resistance', values: [percent] }] }).explicits[0]!;

      expect(range.unit ? inUnit(range.unit, raw!) : raw).toBe(shown);
    }
  });

  it('gives every roll that shows so where a range is lowered, its ends in either order', () => {
    expect(rolledValues({ min: 10, max: 20 }, 7, -50)).toEqual([14, 15]);
    expect(rolledValues({ min: 20, max: 10 }, 18, 20)).toEqual([15]);
    expect(() => rolledValues({ min: 1, max: 2, unit: null }, 1, 20)).toThrow('a rule that is no unit');
  });

  it('marks a property as modified where an explicit raises the implicit behind it', () => {
    const bow = { ...SWORD, implicits: ['Flat'] };
    const mods = { ...pool, Flat: mod([['local_minimum_added_chaos_damage', 7, 7], ['local_maximum_added_chaos_damage', 11, 11]], { tagIds: ['chaos'] }) };

    expect(itemProperties(byIds({ item: bow, mods })).chaos).toEqual({ min: 7, max: 11, modified: false });
    expect(itemProperties(byIds({ item: bow, mods, explicits: ['Implicits'] })).chaos).toEqual({ min: 14, max: 22, modified: true });
  });

  it('needs the descriptions for a fixed mod it raises, and not for one it leaves as it is', () => {
    const fixed = (scalable?: false): TooltipMod => ({ ...mod([['fixed', 5, 5]], { stats: ['Fixed line'], statsMarkup: ['Fixed line'] }), rolls: [{ stat: 'fixed', min: 5, max: 5, ...(scalable === false && { scalable }) }] });
    const shown = (one: TooltipMod) => buildTooltip(byIds({ kind: 'item', name: 'Base', item: item(), mods: { ...pool, Fixed: one }, implicits: ['Fixed'], explicits: ['Implicits'] }), DATA);

    expect(() => shown(fixed())).toThrow('mod "Fixed" has values the item raises by 100%, and the input has no descriptions to render them');
    expect(shown(fixed(false)).sections.flat().map((line) => line.map((span) => span.text).join(''))).toContain('Fixed line');
  });

  it('gives the percents in the order of the input, 0 for a line of text, the base\'s own implicits where it names none', () => {
    const { by } = read({ item: item({ implicits: ['Fire'] }), explicits: [{ text: 'A line' }, fire, { id: 'Resistance', values: [21] }] });

    expect(by).toEqual({ implicits: [0], explicits: [0, 21, 0] });
    expect(itemModIncreases(byIds({ item: item(), mods: pool }))).toEqual({ implicits: [], explicits: [] });
  });
});

describe('a flask and a charm', () => {
  const lifeFlask = item({ flask: { kind: 'life', recovery: 50, duration: 30, chargesUsed: 10, chargesMax: 60, buff: null } });
  const manaFlask = item({ flask: { kind: 'mana', recovery: 90, duration: 10, chargesUsed: 10, chargesMax: 1, buff: null } });
  const charm = item({
    flask: { kind: 'charm', recovery: 0, duration: 40, chargesUsed: 20, chargesMax: 40, buff: { lines: ['+25% to Fire Resistance'], linesMarkup: ['+25% to [Fire] Resistance'] } },
  });

  it("shows a flask's recovery and charges, each number in the value colour, the text grey", () => {
    const rows = build({ item: lifeFlask }).sections[0]!;

    expect(rows.map(text)).toEqual(['Recovers 50 Life over 3 Seconds', 'Consumes 10 of 60 Charges on use']);
    expect(rows[0]!.map(({ text: part, colour }) => [part, colour])).toEqual([
      ['Recovers ', 'default'], ['50', 'valuedefault'], [' Life over ', 'default'], ['3', 'valuedefault'], [' Seconds', 'default'],
    ]);
    // The singular texts where the number is 1.
    expect(build({ item: manaFlask }).sections[0]!.map(text)).toEqual(['Recovers 90 Mana over 1 Second', 'Consumes 10 of 1 Charge on use']);
    expect(build({ item: manaFlask, explicits: [] }).sections[0]![0]![1]).toEqual({ text: '90', colour: 'valuedefault' });
    expect(build({ item: item({ flask: { ...lifeFlask.flask!, duration: 10 } }) }).sections[0]!.map(text)[0]).toBe('Recovers 50 Life over 1 Second');
    // Seconds to two places where they are no whole number, as the game writes them.
    expect(build({ item: item({ flask: { ...manaFlask.flask!, duration: 25 } }) }).sections[0]!.map(text)[0]).toBe('Recovers 90 Mana over 2.50 Seconds');
  });

  it("shows the charges a flask holds when given them, and a flask's and a charm's line on how it is used", () => {
    expect(lines(build({ item: lifeFlask, charges: 60 }))).toEqual([
      ['Recovers 50 Life over 3 Seconds', 'Consumes 10 of 60 Charges on use', 'Currently has 60 Charges'],
      ['Right click to drink. Refill at Wells.'],
    ]);
    expect(build({ item: lifeFlask, charges: 1 }).sections[0]!.map(text)[2]).toBe('Currently has 1 Charge');
    expect(build({ item: lifeFlask }).sections.at(-1)![0]![0]).toEqual({ text: 'Right click to drink. Refill at Wells.', colour: 'default', italic: true });
    expect(lines(build({ item: charm })).at(-1)).toEqual(['Used automatically when condition is met.']);
  });

  it('takes off "less Life Recovered", from a life flask alone, and words a flask that works all the time "every"', () => {
    const mods: Record<string, TooltipMod> = {
      Less: mod([['local_flask_life_to_recover_+%_final', -90, -90]], { generationType: 'Unique' }),
      Always: mod([['local_flask_always_drinking', 1, 1]], { generationType: 'Unique' }),
    };
    const row = (flask: typeof lifeFlask, ...explicits: string[]) => build({ item: flask, mods, quality: 20, explicits }).sections[0]!.map(text)[1];

    expect(row(lifeFlask, 'Less')).toBe('Recovers 6 Life over 3 Seconds');
    expect(row(manaFlask, 'Less')).toBe('Recovers 108 Mana over 1 Second');
    expect(row(lifeFlask, 'Always')).toBe('Recovers 60 Life every 3 Seconds');
    expect(row(manaFlask, 'Always')).toBe('Recovers 108 Mana every 1 Second');
  });

  it("shows a charm's duration, charges and effect, and raises its duration by quality", () => {
    expect(lines(build({ item: charm }))[0]).toEqual(['Lasts 4 Seconds', 'Consumes 20 of 40 Charges on use', '+25% to Fire Resistance']);
    expect(lines(build({ item: item({ flask: { ...charm.flask!, duration: 10, buff: { lines: ['Immune to Freeze'] } } }) }))[0]).toEqual([
      'Lasts 1 Second', 'Consumes 20 of 40 Charges on use', 'Immune to Freeze',
    ]);
    const quality = build({ item: charm, quality: 20 }).sections[0]!;

    expect(quality.map(text)[1]).toBe('Lasts 4.80 Seconds');
    expect(quality[1]![1]).toEqual({ text: '4.80', colour: 'augmented' });
  });

  it("applies a flask's and a charm's local mods", () => {
    const mods: Record<string, TooltipMod> = {
      Amount: mod([['local_flask_amount_to_recover_+%', 40, 50], ['local_flask_life_to_recover_+%', 0, 50]]),
      Speed: mod([['local_flask_recovery_speed_+%', 40, 50], ['local_flask_duration_+%', 0, 50]]),
      Instant: mod([['local_flask_recovery_amount_%_to_recover_instantly', 20, 30]]),
      Charges: mod([['local_charges_used_+%', -30, -15], ['local_max_charges_+%', 20, 70]]),
      Final: mod([['local_flask_duration_+%_final', -50, -45]]),
      Duration: mod([['local_charm_duration_+%', 16, 40]]),
      Full: mod([['local_flask_recovers_instantly', 1, 1]]),
      Mana: mod([['local_flask_mana_to_recover_+%', 50, 50]]),
    };
    const flask = itemProperties(byIds({
      item: lifeFlask,
      mods,
      quality: 20,
      explicits: [{ id: 'Amount', values: [45, 10] }, { id: 'Speed', values: [45, 0] }, { id: 'Instant', values: [20] }, { id: 'Charges', values: [-17, 25] }],
    })).flask;

    // 50 x 1.2 x 1.55 = 93, 80% of it over time: 74; 3 / 1.45 = 2.07 -> 2.1 seconds; 10 x 0.83 -> 8; 60 x 1.25 = 75.
    expect(flask).toEqual({
      kind: 'life',
      recovery: { value: 74, modified: true },
      duration: { value: 2.1, modified: true },
      constant: false,
      chargesUsed: { value: 8, modified: true },
      chargesMax: { value: 75, modified: true },
    });
    expect(itemProperties(byIds({ item: manaFlask, mods, explicits: ['Mana', { id: 'Final', values: [-50] }] })).flask).toMatchObject({
      recovery: { value: 135 },
      duration: { value: 0.5 },
    });
    expect(itemProperties(byIds({ item: lifeFlask, mods, explicits: ['Full'] })).flask?.recovery).toEqual({ value: 0, modified: true });
    // All at once: no recovery over time to show.
    expect(buildTooltip(byIds({ kind: 'item', name: 'Flask', item: lifeFlask, mods, explicits: ['Full'] }), DATA).sections[0]!.map(text)).toEqual([
      'Consumes 10 of 60 Charges on use',
    ]);
    expect(itemProperties(byIds({ item: charm, mods, explicits: [{ id: 'Duration', values: [20] }] })).flask).toEqual({
      kind: 'charm',
      recovery: null,
      duration: { value: 4.8, modified: true },
      constant: false,
      chargesUsed: { value: 20, modified: false },
      chargesMax: { value: 40, modified: false },
    });
    // Its quality adds to its increased duration: 4 x 1.58 = 6.32, not 4 x 1.38 x 1.2 = 6.62.
    expect(itemProperties(byIds({ item: charm, mods, quality: 20, explicits: [{ id: 'Duration', values: [38] }] })).flask?.duration).toEqual({ value: 6.3, modified: true });
    expect(itemProperties(byIds({ item: item(), mods })).flask).toBeNull();
  });
});

describe('itemProperties', () => {
  it("counts Fists of Stone's defences by the character's level, and the level a mod sets in place of the others'", () => {
    const mods: Record<string, TooltipMod> = {
      Base: mod([['local_hand_wraps_evasion_rating_per_2_levels', 2, 2], ['local_hand_wraps_energy_shield_per_2_levels', 1, 1], ['local_hand_wraps_ward_per_2_levels', 1, 1], ['local_level_requirement_override', 1, 1]], { level: 1 }),
      More: mod([['local_hand_wraps_evasion_rating_per_2_levels', 1, 1]], { level: 60 }),
    };
    const fists = { item: item({ armour: null, implicits: ['Base'] }), mods, explicits: [{ id: 'More', values: [1] }], quality: 20 };
    const got = itemProperties(byIds({ ...fists, character: { level: 97, str: 0, dex: 0, int: 0 } }));

    // 3 x 97 / 2 = 145.5, its fraction dropped, x 1.2 = 174; 48 x 1.2 = 57.6.
    expect([got.evasion, got.energyShield, got.ward]).toEqual([{ value: 174, modified: true }, { value: 58, modified: true }, { value: 58, modified: true }]);
    expect(got.requirements).toEqual({ level: 1, str: 0, dex: 0, int: 0 });
    // Without the character: none to show.
    expect(itemProperties(byIds(fists)).evasion).toBeNull();
  });

  it('scales the defences by the local mods and the quality, as Path of Building does', () => {
    const armour = item({ armour: { armour: 100, evasion: 100, energyShield: 40, ward: 0, block: 20 } });
    const mods: Record<string, TooltipMod> = {
      Flat: mod([['local_base_physical_damage_reduction_rating', 0, 50], ['local_base_evasion_rating', 0, 50], ['local_energy_shield', 0, 50], ['local_ward', 0, 50]]),
      Hybrid: mod([['local_armour_and_evasion_+%', 0, 50], ['local_evasion_and_energy_shield_+%', 0, 50], ['local_armour_and_energy_shield_+%', 0, 50]]),
      All: mod([['local_armour_and_evasion_and_energy_shield_+%', 0, 50], ['local_ward_+%', 0, 50]]),
      Block: mod([['local_additional_block_chance_%', 0, 9], ['local_block_chance_+%', 0, 50]]),
    };
    const got = itemProperties(byIds({
      item: armour,
      mods,
      quality: 20,
      explicits: [{ id: 'Flat', values: [10, 20, 10, 5] }, { id: 'Hybrid', values: [10, 20, 30] }, { id: 'All', values: [5, 10] }, { id: 'Block', values: [3, 10] }],
    }));

    // Armour: (100 + 10) x (1 + (10 + 30 + 5) / 100) x 1.2 = 191.4.
    expect(got.armour).toEqual({ value: 191, modified: true });
    // Evasion: (100 + 20) x 1.35 x 1.2 = 194.4; energy shield (40 + 10) x 1.55 x 1.2 = 93; ward 5 x 1.1 x 1.2 = 6.6.
    expect(got.evasion).toEqual({ value: 194, modified: true });
    expect(got.energyShield).toEqual({ value: 93, modified: true });
    expect(got.ward).toEqual({ value: 7, modified: true });
    // Block is floored and takes no quality: (20 + 3) x 1.1 = 25.3.
    expect(got.block).toEqual({ value: 25, modified: true });
  });

  it('leaves an unchanged value unmarked, and a property the item lacks null', () => {
    const got = properties({ item: item({ armour: { armour: 0, evasion: 30, energyShield: 0, ward: 0, block: 0 } }) });

    expect(got).toMatchObject({ evasion: { value: 30, modified: false }, armour: null, block: null, physical: null, critChance: null, spirit: null });
    expect(got.elemental).toEqual([]);
  });

  it('drops the energy shield and the spirit a mod takes away', () => {
    const mods = { NoEs: mod([['local_hidden_no_energy_shield', 1, 1]]), NoSpirit: mod([['local_cannot_give_spirit', 1, 1]]) };

    expect(itemProperties(byIds({ item: item({ armour: { armour: 0, evasion: 0, energyShield: 50, ward: 0, block: 0 }, spirit: 100 }), mods, implicits: ['NoEs', 'NoSpirit'] })))
      .toMatchObject({ energyShield: null, spirit: null });
  });

  it('scales the spirit by its local increase', () => {
    const mods = { Spirit: mod([['local_spirit_+%', 20, 30]]) };

    expect(itemProperties(byIds({ item: item({ spirit: 100 }), mods, explicits: [{ id: 'Spirit', values: [25] }] })).spirit).toEqual({ value: 125, modified: true });
  });

  it("shortens an attack's time to whole milliseconds, one that comes out whole left whole", () => {
    const mods = { Speed: mod([['local_attack_speed_+%', 0, 100]]) };
    const speed = (attackTime: number, increased: number) =>
      itemProperties(byIds({
        item: item({ weapon: { damageMin: 1, damageMax: 2, critical: 500, attackTime, reloadTime: 0 } }), mods, explicits: [{ id: 'Speed', values: [increased] }],
      })).attacksPerSecond?.value;

    // 743.75 ms are 743, as on a Fanatic Bow; 556 / 1.39 is 400 and 588 / 1.68 is 350, no millisecond less.
    expect([speed(833, 12), speed(556, 39), speed(588, 68), speed(714, 68)]).toEqual([1.35, 2.5, 2.86, 2.35]);
  });

  it("counts what a mod without values does not roll, and rounds a chance's exact half to the even digit", () => {
    const sword = item({ weapon: { damageMin: 62, damageMax: 114, critical: 650, attackTime: 690, reloadTime: 0 } });
    const mods = {
      Molten: mod([['local_weapon_implicit_hidden_%_base_damage_is_fire', 30, 30], ['faster_burn_%', 15, 25]]),
      Crit: mod([['local_critical_strike_chance_+%', 20, 30]]),
    };

    expect(itemProperties(byIds({ item: sword, mods, implicits: ['Molten'], explicits: [{ id: 'Crit', values: [25] }] }))).toMatchObject({
      physical: { min: 43, max: 79 }, elemental: [{ element: 'fire', min: 18, max: 34 }], critChance: { value: 8.12 },
    });
  });

  it('writes the critical hit chance twice on a weapon that bifurcates critical hits', () => {
    const mods = { Twice: mod([['local_weapon_roll_crits_twice', 1, 1]]) };
    const crit = (explicits: string[]) => lines(build({ item: SWORD, mods, explicits })).flat().find((line) => line.includes('5.00%'));

    expect(itemProperties(byIds({ item: SWORD, mods, explicits: ['Twice'] }))).toMatchObject({ critChance: { value: 5, modified: false }, bifurcatesCrits: true });
    expect(itemProperties(byIds({ item: SWORD, mods }))).toMatchObject({ bifurcatesCrits: false });
    expect(crit(['Twice'])).toMatch(/: 5\.00%, 5\.00%$/);
    expect(crit([])).toMatch(/: 5\.00%$/);
  });

  it("gives a weapon's hidden implicit its share of the base damage, as the base's own", () => {
    const dagger = item({ weapon: { damageMin: 10, damageMax: 21, critical: 650, attackTime: 0, reloadTime: 0 } });
    const got = itemProperties(byIds({ item: dagger, mods: MODS, implicits: ['ColdSplit'] }));

    expect(got.physical).toEqual({ min: 5, max: 10, modified: false });
    expect(got.elemental).toEqual([{ element: 'cold', min: 5, max: 10, modified: false }]);
    expect(got.attacksPerSecond).toBeNull();
    expect(got.critChance).toEqual({ value: 6.5, modified: false });
  });

  it('adds hidden flat damage, and drops the physical damage or its quality where a mod says so', () => {
    const staff = item({ weapon: { damageMin: 10, damageMax: 20, critical: 1000, attackTime: 1000, reloadTime: 0 } });
    const mods = {
      Hidden: mod([['local_weapon_implicit_hidden_added_minimum_lightning_damage', 1, 1], ['local_weapon_implicit_hidden_added_maximum_lightning_damage', 30, 30]]),
      NoPhys: mod([['local_weapon_no_physical_damage', 1, 1]]),
      NoQuality: mod([['local_quality_does_not_increase_damage', 1, 1]]),
      Crit: mod([['local_critical_strike_chance', 100, 200], ['local_critical_strike_chance_+%', 10, 20]]),
    };

    expect(itemProperties(byIds({ item: staff, mods, implicits: ['Hidden', 'NoPhys'] }))).toMatchObject({
      physical: null,
      elemental: [{ element: 'lightning', min: 1, max: 30, modified: false }],
    });
    expect(itemProperties(byIds({ item: staff, mods, quality: 20, implicits: ['NoQuality'], explicits: [{ id: 'Crit', values: [150, 10] }] }))).toMatchObject({
      physical: { min: 10, max: 20, modified: false },
      // (10 + 1.5) x 1.1 = 12.65.
      critChance: { value: 12.65, modified: true },
    });
  });

  it('raises the level requirement to four fifths of a mod level, and changes the attributes by local mods', () => {
    const base = item({ dropLevel: 10, req: { str: 20, dex: 30, int: 40 } });
    const mods: Record<string, TooltipMod> = {
      High: mod([], { level: 81 }),
      Lower: mod([['local_level_requirement_+', -5, -5]]),
      Attributes: mod([
        ['local_attribute_requirements_+%', -10, -10], ['local_strength_requirement_+', 5, 5], ['local_strength_requirement_+%', 20, 20],
        ['local_dexterity_requirement_+', 10, 10], ['local_intelligence_requirement_+', 6, 6], ['local_intelligence_requirement_+%', 50, 50],
        ['local_strength_and_intelligence_requirement_+', 4, 4],
      ]),
      None: mod([['local_no_attribute_requirements', 1, 1]]),
    };

    // floor(81 x 0.8) = 64, less 5.
    expect(itemProperties(byIds({ item: base, mods, explicits: ['High', 'Lower', 'Attributes'] })).requirements).toEqual({
      level: 59,
      // (20 + 5 + 4) x 1.1 = 31.9; (30 + 10) x 0.9 = 36; (40 + 6 + 4) x 1.4 = 70.
      str: 31,
      dex: 36,
      int: 70,
    });
    expect(itemProperties(byIds({ item: base, mods, explicits: ['None'] })).requirements).toEqual({ level: 10, str: 0, dex: 0, int: 0 });
  });

  it('draws the requirements an item has, the label grey, the rest white, a number above the character red', () => {
    const base = item({ dropLevel: 62, req: { str: 0, dex: 85, int: 34 } });
    const row = build({ item: base, character: { level: 70, str: 0, dex: 50, int: 34 } }).sections[0]![0]!;

    expect(text(row)).toBe('Requires: Level 62, 85 Dex, 34 Int');
    expect(row.map(({ text: part, colour }) => [part, colour])).toEqual([
      ['Requires: ', 'default'], ['Level ', 'valuedefault'], ['62', 'valuedefault'], [', ', 'valuedefault'], ['85', 'unmet'],
      [' Dex', 'valuedefault'], [', ', 'valuedefault'], ['34', 'valuedefault'], [' Int', 'valuedefault'],
    ]);
    expect(lines(build({ item: item({ dropLevel: 1, req: { str: 0, dex: 15, int: 15 } }) }))).toEqual([['Requires: 15 Dex, 15 Int']]);
    expect(build({ item: base, character: { level: 10, str: 0, dex: 85, int: 34 } }).sections[0]![0]![2]).toEqual({ text: '62', colour: 'unmet' });
  });

  it("applies a socketed augment's stats for the item's slots, and raises the level to the augment's", () => {
    const rune = augment({
      levelRequirement: 30,
      effectStats: [{ slot: 'Martial Weapon', stats: [{ stat: 'local_physical_damage_+%', value: 40 }] }, { slot: 'Armour', stats: [{ stat: 'local_energy_shield', value: 99 }] }],
      bondedStats: [{ slot: '', stats: [{ stat: 'local_attack_speed_+%', value: 10 }] }],
    });
    const sword = itemProperties(byIds({ item: SWORD, mods: MODS, ...sockets([{ augment: rune }]), augmentSlots: ['Martial Weapon'] }));

    expect(sword.physical).toEqual({ min: 14, max: 28, modified: true });
    expect(sword.requirements.level).toBe(30);
    // A line that names no slot applies whatever the item's slots; without them, no slot's line does.
    expect(itemProperties(byIds({ item: SWORD, mods: MODS, ...sockets([{ augment: rune, bonded: true }]) })).attacksPerSecond).toEqual({ value: 1.38, modified: true });
    expect(itemProperties(byIds({ item: SWORD, mods: MODS, ...sockets([{ augment: rune }]) })).physical).toEqual({ min: 10, max: 20, modified: false });
    // An augment of an older rune-extractor has no stats: only its level counts.
    expect(itemProperties(byIds({ item: SWORD, mods: MODS, ...sockets([{ augment: augment() }]) })).physical).toEqual({ min: 10, max: 20, modified: false });
  });

  it('throws for a mod it cannot look up or a roll count that does not match', () => {
    expect(() => itemProperties(byIds({ item: item(), mods: MODS, explicits: ['constructor'] }))).toThrow('no mod "constructor"');
    expect(() => itemProperties(byIds({ item: item(), mods: MODS, explicits: [{ id: 'Fire', values: [1] }] }))).toThrow('mod "Fire" has 2 rolls, given 1 values');
    // @ts-expect-error: ranges only with the values they are the ranges of.
    expect(() => itemProperties(byIds({ item: item(), mods: MODS, explicits: [{ id: 'Fire', ranges: [[1, 2], [3, 4]] }] }))).not.toThrow();
    expect(() => itemProperties(byIds({ item: item(), mods: MODS, explicits: [{ id: 'Fire', values: [1, 2], ranges: [[1, 2]] }] }))).toThrow(
      'mod "Fire" has 2 rolls, given 1 ranges',
    );
  });

  it("shows an item's text lines after its mods, an implicit's among the implicits, and sums none", () => {
    const { implicitTexts, explicitTexts, implicits, explicits } = itemMods({ item: item(), mods: MODS, implicits: [{ text: 'Implicit text' }], explicits: [{ text: 'Explicit text' }] });

    expect([implicitTexts, explicitTexts, implicits, explicits]).toEqual([[{ text: 'Implicit text', unrecognised: true }], [{ text: 'Explicit text', unrecognised: true }], [], []]);
  });
});

describe('buildTooltip, the marks of an item\'s mods', () => {
  // Every mod of its own stat; Pool is of the desecrated pool.
  const mods = Object.fromEntries(['Plain', 'Fractured', 'Crafted', 'Desecrated', 'Both'].map((id) => [id, mod([], { stats: [id], level: 50 })]));
  const input = {
    item: item({ rarity: 'unique' }),
    mods: { ...mods, Pool: mod([], { stats: ['Pool'], domain: 'Unveiled' }), Last: mod([], { stats: ['Last'], generationType: 'Suffix' }) },
    explicits: [
      { id: 'Crafted', crafted: true }, { id: 'Desecrated', desecrated: true }, 'Pool', 'Plain', { text: 'A line of the app' }, { id: 'Fractured', fractured: true }, 'Last', { id: 'Both', fractured: true, crafted: true },
    ],
  } satisfies Partial<ItemEntriesInput>;
  const words = (tooltip: Tooltip) => tooltip.sections.at(-1)!.map((line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join(''));

  it('shows them in the order of the game: fractured, the others, desecrated, crafted', () => {
    expect(words(build(input))).toEqual(['Both', 'Fractured', 'Plain', 'Last', 'Desecrated', 'Pool', 'Crafted', 'A line of the app']);
  });

  it('keeps that order in each group of the advanced view', () => {
    expect(words(build({ ...input, advanced: true }))).toEqual(['Both', 'Fractured', 'Plain', 'Desecrated', 'Pool', 'Crafted', 'Last', 'A line of the app']);
  });

  it('groups the lines of text by their type and marks, each as a mod of them, and raises none', () => {
    const texts = {
      item: item({ rarity: 'unique' }),
      mods: input.mods,
      explicits: [
        { text: 'Bare' }, { text: 'Made', type: 'Suffix', crafted: true }, 'Plain', { text: 'Own', type: 'Unique' }, { text: 'Dark', type: 'Prefix', tier: 2, desecrated: true },
        { text: 'High', type: 'Prefix', tier: 1 }, { text: 'Kept', type: 'Suffix', fractured: true }, { text: 'Marked', crafted: true },
      ],
    } satisfies Partial<ItemEntriesInput>;
    const edges = (tooltip: Tooltip) => tooltip.sections.at(-1)!.map((line) => line.filter((span) => span.edge !== undefined && span.text !== '').map((span) => span.text));
    const advanced = marked({ ...texts, advanced: true });

    expect(words(build(texts))).toEqual(['Kept', 'Plain', 'Own', 'High', 'Dark', 'Made', 'Marked', 'Bare']);
    expect(words(advanced)).toEqual(['Plain', 'High', 'Dark', 'Kept', 'Made', 'Own', 'Marked', 'Bare']);
    expect(edges(advanced)).toEqual([['Prefix'], ['T1'], ['T2'], ['Suffix'], [], ['Unique', 'U'], [], []]);
    expect(advanced.symbol).toBe('green-gem');
    expect(itemModIncreases(byIds(texts)).explicits).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("draws them in the game's colours, a desecrated one in the mods'", () => {
    const of = (one: Tooltip) => Object.fromEntries(one.sections.at(-1)!.map((line) => [line.at(-1)!.text, line.at(-1)!.colour]));
    const tooltip = build(input);
    const advanced = build({ ...input, advanced: true });

    expect(of(tooltip)).toMatchObject({ Both: 'FracturedCraftedModBase', Fractured: 'fractured', Plain: 'magic', Desecrated: 'magic', Crafted: 'crafted' });
    expect(of(advanced)).toEqual(of(tooltip));
  });

  // The data of a tooltip-extractor that has the marks' art and colours.
  const green: TooltipData = {
    ...DATA,
    art: { ...DATA.art, item: { modBand: 'dark-band', desecratedSymbol: 'green-gem', desecratedBand: 'green-band', breachBand: 'purple-band', vaalSymbol: 'mask', hinekorasLock: 'eye' } },
    strings: { ...DATA.strings, ItemPopupHinekorasLockFunctionText: 'The Lock foresees.' },
    colours: { ...DATA.colours, vaalmutated: '#ad3340', VeiledModAbyssHighlighted: '#a7d856', VeiledModBreachHighlighted: '#d073cb' },
  };
  const marked = (extra: Partial<ItemEntriesInput>, data = green) => buildTooltip(byIds({ kind: 'item', name: 'Base', descriptions: DESCRIPTIONS, ...input, ...extra }), data);
  /** Each band with the line it starts at, how many lines it is behind and the edge it is at. */
  const banded = (tooltip: Tooltip) =>
    tooltip.sections.flat().flatMap((line) => line.flatMap(({ band, lines: count = 1, edge = 'both' }) => (band === undefined ? [] : [[band, text(line.filter((span) => span.edge === undefined)), count, edge]])));
  const two = { ...input.mods, Desecrated: mod([], { stats: ['One', 'Two'] }) };

  it('marks an item with a desecrated mod: the gem in the header, a band behind each of its lines', () => {
    const tooltip = marked({ mods: two });

    expect(tooltip.symbol).toBe('green-gem');
    expect(banded(tooltip)).toEqual([['green-band', 'One', 1, 'both'], ['green-band', 'Two', 1, 'both'], ['green-band', 'Pool', 1, 'both']]);
  });

  it('draws the bands of the advanced view: one at the left for a group, one at the right for a mod, a desecrated one at both ends', () => {
    const tooltip = marked({ advanced: true, mods: two, explicits: ['Plain', { id: 'Desecrated', desecrated: true }, 'Last', { text: 'A line of the app' }], implicits: ['Plain'] });

    expect(tooltip.symbol).toBe('green-gem');
    expect(banded(tooltip)).toEqual([
      ['dark-band', 'Plain', 1, 'left'], ['dark-band', 'Plain', 1, 'right'],
      ['dark-band', 'Plain', 3, 'left'], ['dark-band', 'Plain', 1, 'right'], ['green-band', 'One', 2, 'both'],
      ['dark-band', 'Last', 1, 'left'], ['dark-band', 'Last', 1, 'right'],
    ]);
    // The label is the first line's, whatever the group's height.
    expect(tooltip.sections.at(-1)![0]!.slice(0, 2)).toEqual([
      { text: '', colour: 'magic', band: 'dark-band', edge: 'left', lines: 3 }, { text: 'Prefix', colour: '#aaaaaa', edge: 'left' },
    ]);
  });

  it('draws the enchantments as one group without a label', () => {
    const enchants = { Notable: mod([['mod_granted_passive_hash', 0, 0]], { generationType: 'Unique', stats: [] }), Corruption: mod([], { stats: ['One', 'Two'], generationType: 'Corrupted' }) };
    const tooltip = marked({ advanced: true, mods: enchants, explicits: [], enchants: [{ id: 'Notable', values: [1] }, 'Corruption'], passives: { 1: { name: 'Doomsayer' } } });

    expect(banded(tooltip)).toEqual([['dark-band', 'Allocates Doomsayer', 3, 'left'], ['dark-band', 'Allocates Doomsayer', 1, 'right'], ['dark-band', 'One', 2, 'right']]);
    expect(tooltip.sections.at(-1)!.flat().filter((span) => span.text === 'E').map((span) => span.lines)).toEqual([undefined, 2]);
  });

  it('marks a desecrated mod of the Genesis Tree in purple, the gem green all the same', () => {
    const weighs = (weight: number) => mod([], { stats: ['Gigantic'], generationType: 'Unique', domain: 'Unveiled', spawnWeights: [{ tag: 'breach_desecration', weight }, { tag: 'belt', weight: 1 }] });
    const shown = (weight: number, advanced: boolean) => marked({ advanced, mods: { Genesis: weighs(weight) }, explicits: ['Genesis'] });
    const mark = (tooltip: Tooltip) => tooltip.sections.at(-1)![0]!.find((span) => span.text === 'U')!.colour;

    expect(shown(1, false).symbol).toBe('green-gem');
    expect(banded(shown(1, false))).toEqual([['purple-band', 'Gigantic', 1, 'both']]);
    expect(mark(shown(1, true))).toBe('VeiledModBreachHighlighted');
    expect(banded(shown(0, false))).toEqual([['green-band', 'Gigantic', 1, 'both']]);
    expect(mark(shown(0, true))).toBe('VeiledModAbyssHighlighted');
  });

  it("draws the Vaal unique modifiers white and together, among the unique's own with a red V in the advanced view", () => {
    const own = (text: string, extra: object = {}) => mod([], { stats: [text], generationType: 'Unique', ...extra });
    const changed = {
      item: item({ origin: { id: 'Vaal', format: 'Vaal {0}' } }),
      mods: { First: own('First'), Changed: own('Changed', { tagIds: ['mutatedunique_vaal'] }), Third: own('Third') },
      explicits: ['First', 'Changed', 'Third'],
    };
    const usual = marked(changed);
    const advanced = marked({ ...changed, advanced: true });
    const marks = (data: TooltipData) => marked({ ...changed, advanced: true }, data).sections.at(-1)!.map((line) => line.filter((span) => span.edge === 'right' && span.text !== '').map((span) => [span.text, span.colour]));

    expect(usual.symbol).toBe('mask');
    expect(usual.sections.at(-1)!.map((line) => [line[0]!.text, line[0]!.colour])).toEqual([['First', 'magic'], ['Third', 'magic'], ['Changed', '#ffffff']]);
    // Before the unique's own where the item has a Vaal one first.
    expect(marked({ ...changed, explicits: ['Changed', 'First', 'Third'] }).sections.at(-1)!.map((line) => line[0]!.text)).toEqual(['Changed', 'First', 'Third']);
    expect(advanced.sections.at(-1)!.map((line) => [line.at(-1)!.text, line.at(-1)!.colour])).toEqual([['First', 'magic'], ['Changed', '#ffffff'], ['Third', 'magic']]);
    expect(banded(advanced).slice(-4)).toEqual([['dark-band', 'First', 3, 'left'], ['dark-band', 'First', 1, 'right'], ['dark-band', 'Changed', 1, 'right'], ['dark-band', 'Third', 1, 'right']]);
    expect(marks(green)).toEqual([[['U', '#aaaaaa']], [['V', 'vaalmutated']], [['U', '#aaaaaa']]]);
    expect(marks(DATA)[1]).toEqual([['V', '#aaaaaa']]);
  });

  it('draws the mask on every Vaal unique, on no unique of another origin, and the gem over it', () => {
    const plain = { explicits: ['Plain'] };
    const vaal = { id: 'Vaal', format: 'Vaal {0}' };

    expect(marked({ ...plain, origin: vaal }).symbol).toBe('mask');
    expect(marked({ ...plain, origin: { id: 'Ezomyte', format: 'Ezomyte {0}' } })).not.toHaveProperty('symbol');
    expect(marked({ ...plain, origin: null, item: item({ origin: vaal }) })).not.toHaveProperty('symbol');
    expect(marked({ ...plain, origin: vaal }, DATA)).not.toHaveProperty('symbol');
    expect(marked({ explicits: ['Pool'], origin: vaal }).symbol).toBe('green-gem');
  });

  it("ends in Hinekora's Lock, its eye on a line of its own, after the flavour text", () => {
    const { sections } = marked({ explicits: ['Plain'], flavourText: ['Flavour'], hinekorasLock: true });
    const words = { text: 'The Lock foresees.', colour: 'default', italic: true };

    expect(sections.at(-2)!.map(text)).toEqual(['Flavour']);
    expect(sections.at(-1)).toEqual([[{ text: '', colour: 'default', image: 'eye', imageHeight: 1.6 }], [words]]);
    expect(marked({ explicits: ['Plain'], hinekorasLock: true }, { ...green, art: DATA.art }).sections.at(-1)).toEqual([[words]]);
    expect(() => marked({ explicits: ['Plain'], hinekorasLock: true }, DATA)).toThrow('no client string "ItemPopupHinekorasLockFunctionText"');
  });

  it('marks no other item, nor one drawn from data without the art', () => {
    const others = marked({ explicits: ['Plain', { id: 'Fractured', fractured: true }, { id: 'Crafted', crafted: true }], implicits: ['Pool'] });

    expect(others).not.toHaveProperty('symbol');
    expect(banded(others)).toEqual([]);
    expect(marked({}, DATA)).not.toHaveProperty('symbol');
    expect(banded(marked({}, DATA))).toEqual([]);
    expect(banded(marked({ advanced: true }, DATA))).toEqual([]);
  });

  it("draws a desecrated mod's mark at the right edge in green, in the other marks' colour without it", () => {
    const uniques = { Plain: mod([], { stats: ['Plain'], generationType: 'Unique' }), Pool: mod([], { stats: ['Pool'], generationType: 'Unique', domain: 'Unveiled' }) };
    const marks = (data: TooltipData) =>
      marked({ advanced: true, mods: uniques, explicits: ['Plain', 'Pool'] }, data).sections.at(-1)!.map((line) => line.find((span) => span.edge === 'right' && span.band === undefined)!.colour);

    expect(marks(green)).toEqual(['#aaaaaa', 'VeiledModAbyssHighlighted']);
    expect(marks(DATA)).toEqual(['#aaaaaa', '#aaaaaa']);
  });

  it('counts half the level of a fractured one in the requirement', () => {
    const level = (explicit: object) => itemProperties(byIds({ item: item({ dropLevel: 1 }), mods: input.mods, explicits: [{ id: 'Plain', ...explicit }] })).requirements.level;

    expect([level({}), level({ crafted: true }), level({ desecrated: true }), level({ fractured: true })]).toEqual([40, 40, 40, 20]);
    // An implicit and an enchantment have no marks: one given counts for nothing.
    const other = (kind: 'implicits' | 'enchants') => itemProperties(byIds({ item: item({ dropLevel: 1 }), mods: input.mods, [kind]: [{ id: 'Plain', fractured: true }] })).requirements.level;

    expect([other('implicits'), other('enchants')]).toEqual([40, 40]);
  });
});

describe("an item tooltip's advanced view (Alt)", () => {
  /** A line's text with its edge labels apart: `[left, text, right]`. */
  const edged = (line: Line): [string, string, string] => [
    line.filter((span) => span.edge === 'left').map((span) => span.text).join(''),
    text(line.filter((span) => span.edge === undefined)),
    line.filter((span) => span.edge === 'right').map((span) => span.text).join(''),
  ];
  const ladder = { domain: 'Item', group: 'Life', spawnWeights: [{ tag: 'ring', weight: 0 }, { tag: 'default', weight: 100 }] };
  const TIERED: Record<string, TooltipMod> = {
    ...MODS,
    LifeTop: mod([['base_maximum_life', 21, 30]], { ...ladder, level: 60, tier: 3 }),
    LifeMid: mod([['base_maximum_life', 10, 20]], { ...ladder, level: 40, tier: 2 }),
    LifeLow: mod([['base_maximum_life', 1, 9]], { ...ladder, level: 1, tier: 1 }),
    Hybrid: mod([['base_maximum_life', 5, 9], ['local_attack_speed_+%', 1, 3]], { generationType: 'Suffix' }),
    Hidden: mod([['local_weapon_implicit_hidden_%_base_damage_is_cold', 50, 50]]),
    Essence: mod([['local_attack_speed_+%', 4, 4]], { generationType: 'Essence' }),
  };
  const BOW = item({ classLabel: 'Bow', classLabelMarkup: '[Bow]', tags: ['bow', 'default'] });
  const advanced = (input: Partial<ItemEntriesInput>): Tooltip => build({ item: BOW, mods: TIERED, advanced: true, ...input });

  it('names the item level by the class', () => {
    expect(advanced({ itemLevel: 78 }).sections[0]![0]).toEqual([
      { text: 'Bow', colour: 'default' },
      { text: ': ', colour: 'default' },
      { text: 'Item Level 78', colour: 'valuedefault' },
    ]);
    expect(lines(advanced({}))[0]).toEqual(['Bow']);
    expect(lines(build({ item: BOW, itemLevel: 78 }))[0]).toEqual(['Bow']);
  });

  it('shows each mod on its own at value(range), prefixes then suffixes, each group labelled and each mod tiered', () => {
    const tooltip = advanced({
      explicits: [
        { id: 'Speed', values: [6] },
        { id: 'LifeMid', values: [15] },
        'Phys',
        { id: 'Hybrid', values: [7, 2] },
        'Hidden',
        { id: 'LifeTop', values: [25] },
        'Essence',
      ],
    });

    expect(tooltip.sections.at(-1)!.map(edged)).toEqual([
      ['Prefix', '+15(10-20) to maximum Life', 'T2'],
      // No values: its whole range, as mod-extractor wrote it.
      ['', 'local_physical_damage_+% (40-49)', ''],
      ['', '+25(21-30) to maximum Life', 'T1'],
      ['Suffix', '6(5-7)% increased Attack Speed', ''],
      ['', '+7(5-9) to maximum Life', ''],
      ['', '2(1-3)% increased Attack Speed', ''],
      ['', '4% increased Attack Speed', ''],
    ]);
  });

  it("shows the implicits each on its own, labelled and marked as the game does, and no tier where the item or the mods say too little", () => {
    const tooltip = advanced({ implicits: [{ id: 'LifeTop', values: [22] }, { id: 'Life', values: [12] }], explicits: [{ id: 'LifeLow', values: [5] }] });

    expect(tooltip.sections.slice(-2).map((section) => section.map(edged))).toEqual([
      [['Implicit', '+22(21-30) to maximum Life', 'I'], ['', '+12(10-20) to maximum Life', 'I']],
      [['Prefix', '+5(1-9) to maximum Life', 'T3']],
    ]);
    expect(edged(build({ item: item(), mods: TIERED, advanced: true, explicits: [{ id: 'LifeLow', values: [5] }] }).sections.at(-1)![0]!)).toEqual([
      'Prefix',
      '+5(1-9) to maximum Life',
      '',
    ]);
    expect(edged(advanced({ explicits: [{ id: 'Life', values: [12] }] }).sections.at(-1)![0]!)[2]).toBe('');
    // A mod above it in its ladder without what a tier reads is no rung of it: the tier counts without it.
    const partial = { ...TIERED, LifeBare: mod([['base_maximum_life', 40, 50]], { group: 'Life', domain: 'Item', level: 80 }) };
    expect(edged(advanced({ mods: partial, explicits: [{ id: 'LifeTop', values: [25] }] }).sections.at(-1)![0]!)[2]).toBe('T1');
    // A mod with no line to show leaves no labelled line behind.
    expect(lines(advanced({ explicits: ['Hidden'] }))).toEqual([['Bow']]);
  });

  it("labels a unique's own mods and marks each with a U, after any prefix or suffix", () => {
    const unique = { ...TIERED, Duration: mod([['local_attack_speed_+%', 10, 20]], { generationType: 'Unique' }) };

    expect(advanced({ mods: unique, explicits: [{ id: 'Duration', values: [15] }, 'FixedLife'] }).sections.at(-1)!.map(edged)).toEqual([
      ['Unique', '15(10-20)% increased Attack Speed', 'U'],
      ['', '+7 to maximum Life', 'U'],
    ]);
  });

  it("counts the tiers over the ladders the input gives, in place of the mods' own", () => {
    // The item's mods alone, and the ladders apart: LifeLow is T3 of the three rungs.
    const rungs = Object.fromEntries(['LifeTop', 'LifeMid', 'LifeLow'].map((id) => {
      const { domain, generationType, group, level, tier, spawnWeights } = TIERED[id]!;

      return [id, { domain: domain!, generationType, group: group!, level, tier: tier!, spawnWeights: spawnWeights! }];
    }));
    const tooltip = advanced({ mods: { LifeLow: TIERED.LifeLow! }, modLadders: rungs, explicits: [{ id: 'LifeLow', values: [5] }] });

    expect(edged(tooltip.sections.at(-1)![0]!)).toEqual(['Prefix', '+5(1-9) to maximum Life', 'T3']);
  });

  it("counts a desecrated mod's tier with the tag a bone gives the item, none without the bones", () => {
    const breach = mod([['base_maximum_life', 1, 9]], { domain: 'Unveiled', group: 'Breach', level: 1, tier: 1, spawnWeights: [{ tag: 'breach_desecration', weight: 1 }] });
    const mark = (input: Partial<ItemEntriesInput>) =>
      edged(advanced({ item: { ...BOW, itemClass: 'Ring' }, mods: { Breach: breach }, explicits: [{ id: 'Breach', values: [5] }], ...input }).sections.at(-1)![0]!)[2];

    expect([mark({}), mark({ bones: [{ itemClasses: ['Ring'], tag: 'breach_desecration' }] })]).toEqual(['', 'T1']);
  });

  it('keeps a whole range for a mod without values and without descriptions', () => {
    const bare = (explicits: ItemTooltipInput['explicits']): Tooltip =>
      buildTooltip(byIds({ kind: 'item', name: 'Base', item: BOW, mods: TIERED, advanced: true, ...(explicits && { explicits }) }), DATA);

    expect(bare(['LifeMid']).sections.at(-1)!.map(edged)).toEqual([['Prefix', 'base_maximum_life (10-20)', 'T2']]);
    expect(() => bare([{ id: 'LifeMid', values: [12] }])).toThrow('mod "LifeMid" has values');
  });
});
