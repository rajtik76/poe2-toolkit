/**
 * Items of the game (1.0.1.2.2, copied with Ctrl+C or seen on the market in the league of that patch) against the
 * properties the toolkit works out, from a real GGPK extract: the toolkit compared with the game, not with its own older
 * output. The expected numbers are the game's.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import type { StatDescriptions } from '@poe2-toolkit/ggpk';
import { assembleItem } from '@poe2-toolkit/item-core';
import type { AssembleData, ItemInstance, ItemParts, UniqueDefinition } from '@poe2-toolkit/item-core';
import { buildItems, buildQualityTypes } from '@poe2-toolkit/item-extractor';
import type { ItemData, QualityTypes } from '@poe2-toolkit/item-extractor';
import { buildModDescriptions, buildMods, stonefistSources } from '@poe2-toolkit/mod-extractor';
import type { ModData } from '@poe2-toolkit/mod-extractor';
import { buildTooltip, instanceData, itemInstanceInput, itemModIncreases, itemProperties, itemSkillLines, jewelInfo, TOOLTIP_COLOURS } from '@poe2-toolkit/tooltip-core';
import type { ItemInstanceData, ItemProperties, ItemTooltipInput, Line, Tooltip, TooltipData, TooltipItemGrantedSkill, TooltipItemMod } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import { extractTooltips } from '../src/index.js';
import { baseId } from './named';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CONFIG = join(EXTRACT, 'config.json');

function available(): boolean {
  return ['BaseItemTypes', 'Mods'].every((table) => existsSync(join(TABLES_DIR, `${table}.json`))) && existsSync(CONFIG);
}

describe.skipIf(!available())("items' properties as the game shows them", () => {
  let items: ItemData;
  let mods: ModData;
  let data: TooltipData;
  let descriptions: StatDescriptions;
  let qualityTypes: QualityTypes;

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(CONFIG, 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, cacheDir: join(EXTRACT, '.cache'), tablesDir: TABLES_DIR });

    const [builtItems, builtMods, tooltips] = await Promise.all([buildItems(source), buildMods(source), extractTooltips(source)]);

    items = builtItems;
    mods = builtMods;
    data = tooltips.data;
    descriptions = await buildModDescriptions(source, mods);
    qualityTypes = await buildQualityTypes(source);
  }, 60_000);

  /** A base by the name on the item: its id. */
  const id = (name: string): string => baseId(items, name);

  /** The properties of a base with mods, each by its id alone (its level counts) or with the values it rolled. */
  function properties(base: string, explicits: (string | [string, ...number[]])[], quality = 0): ItemProperties {
    const named = explicits.map((mod) => (typeof mod === 'string' ? mod : { id: mod[0], values: mod.slice(1) as number[] }));

    return itemProperties({ base: id(base), items, mods, explicits: named, quality });
  }

  it('takes every skill an item or a mod of the game grants by its id, at the levels of its gem alone', () => {
    const granted = [...Object.values(items), ...Object.values(mods)].flatMap(({ grantedSkills }) => grantedSkills ?? []);
    const gems = Object.fromEntries(granted.map((skill) => [skill.gem, skill]));
    const belt = id('Ornate Belt');
    const taken = (gem: string, level: number) => {
      try {
        return itemSkillLines({ base: belt, items, mods, gems, grantedSkills: [{ gem, level }] }, data).length === 1;
      } catch {
        return false;
      }
    };
    // What each skill gets wrong: a level of its gem refused, or one past them taken.
    const wrong = Object.entries(gems).flatMap(([gem, { minLevel = 1, maxLevel }]) => [
      ...[minLevel, maxLevel].filter((level) => !taken(gem, level)).map((level) => `${gem} refuses ${level}`),
      ...[minLevel - 1, maxLevel + 1, 66, 99].filter((level) => taken(gem, level)).map((level) => `${gem} takes ${level}`),
    ]);

    expect(Object.keys(gems).length).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });

  it('requires four fifths of the highest level among its mods, rounded down', () => {
    const level = (base: string, ...explicits: string[]) => properties(base, explicits).requirements.level;

    // Rare and magic, by a prefix or a suffix.
    expect(level('Prismatic Ring', 'FireDamagePercent5', 'ChaosResist5')).toBe(54);
    expect(level('Heavy Belt', 'IncreasedLife10', 'LightningResist6')).toBe(52);
    expect(level('Jade Amulet', 'IncreasedMana11', 'Intelligence6')).toBe(56);
    expect(level('Voltaic Staff', 'IncreasedManaTwoHandWeapon9', 'ManaGainedFromEnemyDeath6')).toBe(48);
    expect(level('Ultimate Life Flask', 'FlaskExtraLifeCostsMana5_', 'FlaskExtraCharges1')).toBe(64);
    expect(level('Stone Charm', 'CharmIncreasedDuration5')).toBe(62);
    // Uniques: Defiance of Destiny, Ventor's Gamble, Adonia's Ego, Lavianga's Spirits.
    expect(level('Jade Amulet', 'UniqueMaximumLifeIncrease6')).toBe(56);
    expect(level('Gold Ring', 'UniqueIncreasedLife39')).toBe(64);
    expect(level('Siphoning Wand', 'UniqueGlobalSpellGemsLevel2')).toBe(65);
    expect(level('Gargantuan Mana Flask', 'UniqueAlwaysDrinkingFlask1', 'UniqueFlaskRecoveryAmount1')).toBe(49);
    // Three of a Corona Amulet.
    expect([level('Corona Amulet', 'IncreasedEnergyShield10', 'ColdResist7'), level('Corona Amulet', 'CastSpeedJewellery4'), level('Corona Amulet', 'FireResist7')]).toEqual([64, 40, 56]);
    // A normal item, by its implicit.
    expect(level('Visceral Quiver')).toBe(64);
    expect(level('Pearlescent Amulet')).toBe(30);
    // The base's own where it is higher: Bramble Jack, Grim Visage.
    expect(level('Sleek Jacket', 'ReducedPoisonDuration5', 'LocalBaseEvasionRatingAndEnergyShield8___')).toBe(65);
    expect(level('Divine Crown', 'IncreasedLife9')).toBe(75);
  });

  it("writes a range in the order of its roll's ends in the advanced view", () => {
    const line = (base: string, mod: string, value: number): string =>
      buildTooltip({ kind: 'item', base: id(base), items, mods, descriptions, implicits: [], explicits: [{ id: mod, values: [value] }], advanced: true }, data)
        .sections.flatMap((section) => section.map((spans) => spans.filter((span) => span.edge === undefined).map((span) => span.text).join('')))
        .find((text) => /\(\d+-\d+\)/.test(text))!;

    // Damnation Thread, Flourishing Mail Belt, Chimeric Girdle.
    expect(line('Ornate Belt', 'BeltImplicitReducedCharmChargesUsed1', -12)).toBe('12(15-10)% reduced Charm Charges used');
    expect(line('Ornate Belt', 'BeltReducedCharmChargesUsed1', -10)).toBe('10(10-8)% reduced Charm Charges used');
    expect(line('Mail Belt', 'BeltImplicitReducedFlaskChargesUsed1', -14)).toBe('14(15-10)% reduced Flask Charges used');
    expect(line('Double Belt', 'BeltReducedFlaskChargesUsed3', -14)).toBe('14(16-14)% reduced Flask Charges used');
    // Lavianga's Spirits and two changed Flesh Crucibles.
    expect(line('Gargantuan Mana Flask', 'UniqueFlaskRecoveryAmount1', -75)).toBe('75(80-70)% reduced Amount Recovered');
    expect(line('Diamond', 'UniqueMutatedVaalVivisectionPriceDefences', -16)).toBe('16(20-10)% less Armour, Evasion and Energy Shield');
    expect(line('Diamond', 'UniqueMutatedVaalVivisectionPriceMovementSpeed', -14)).toBe('14(20-10)% less Movement Speed');
    // Bramble Jack: the stat of its second line is positive in the data, though the line says "reduced".
    expect(line('Sleek Jacket', 'ReducedPoisonDuration5', -60)).toBe('60(60-56)% reduced Poison Duration on you');
    expect(line('Sleek Jacket', 'EssenceReducedCriticalDamageAgainstYou1', 48)).toBe('Hits against you have 48(40-50)% reduced Critical Damage Bonus');
  });

  it('writes the critical hit chance of a spear that bifurcates critical hits twice, and a mod without values in the order of the game', () => {
    const shown = (base: string, mod: string, advanced: boolean): string[] =>
      buildTooltip({ kind: 'item', base: id(base), items, mods, descriptions, explicits: [mod], advanced }, data)
        .sections.flatMap((section) => section.map((spans) => spans.filter((span) => span.edge === undefined).map((span) => span.text).join('')));

    // Tangletongue's modifier.
    expect(shown('Forked Spear', 'UniqueRollCriticalChanceTwice1', false).find((line) => line.startsWith('Critical Hit Chance'))).toMatch(/^Critical Hit Chance: (\d+\.\d\d%), \1$/);

    for (const advanced of [false, true]) {
      expect(shown('Soldier Cuirass', 'LocalIncreasedArmourAndBase1', advanced).slice(-2)).toEqual(['+(5-9) to Armour', '(6-13)% increased Armour']);
    }
  });

  it('writes the names some values stand for, with "(...)" for their range in the advanced view', () => {
    const last = (mod: string, values: number[], advanced: boolean) =>
      buildTooltip({ kind: 'item', base: id('Diamond'), rarity: 'unique', items, mods, descriptions, explicits: [{ id: mod, values }], advanced }, data)
        .sections[1]!.map((spans) => spans.filter((span) => span.edge === undefined).map((span) => span.text).join(''));

    // Two Flesh Crucibles and a Pale Sovereign's Demand of the game (1.0.1.2.3).
    for (const [mod, value, line] of [
      ['UniqueRandomKeystoneFromTable1', 22, 'Glancing Blows'], ['UniqueMutatedVaalRandomKeystoneFromTable', 30, 'Scarred Faith'],
      ['UniqueConquerorJewelLesserAffinity1', 1, 'Grants Lesser Molten Affinity'],
    ] as const) {
      expect(last(mod, [value], false)).toEqual([line]);
      expect(last(mod, [value], true)).toEqual([`${line}(...)`]);
    }
  });

  it('shows the skill an item grants in one section with its implicits', () => {
    const shown = ({ name, ...input }: Partial<ItemTooltipInput> & { name: string }): string[][] =>
      buildTooltip({ kind: 'item', base: id(name), items, mods, descriptions, ...input }, data).sections
        .map((section) => section.map((spans) => spans.filter((span) => span.edge === undefined).map((span) => span.text).join('').trim()));
    // Blood Strap, a Conqueror's belt: the skill at its level, and the modifier's own line, fractured.
    const belt = shown({
      name: 'Ornate Belt', rarity: 'rare', grantedSkills: [{ gem: 'Metadata/Items/Gems/SkillGemPurityOfFire', level: 18 }],
      implicits: [{ id: 'BeltImplicitReducedCharmChargesUsed1', values: [-15] }, { id: 'BeltImplicitCharmSlots2', values: [1] }],
      explicits: [{ id: 'ConquerorsBeltPurityOfFire1', values: [1], fractured: true }],
    });

    expect(belt.slice(1)).toEqual([['Grants Skill: Level 18 Purity of Fire', 'Has 1 Charm Slot', '15% reduced Charm Charges used'], ['Grants Skill: Purity of Fire']]);

    // Tangletongue's base, in both views.
    for (const advanced of [false, true]) {
      expect(shown({ name: 'Forked Spear', advanced })).toContainEqual(['Grants Skill: Spear Throw', 'Final Strikes can be performed twice in succession']);
    }
  });

  it('requires two fifths of the level of a fractured mod', () => {
    const level = (base: string, mod: string, fractured: boolean) => itemProperties({ base: id(base), items, mods, explicits: [{ id: mod, fractured }] }).requirements.level;

    // Grim Scratch and a Glass Shank, whose other mods are of level 2 at most and of 8.
    expect([level('Bone Wand', 'SpellDamageGainedAsFire2', true), level('Bone Wand', 'SpellDamageGainedAsFire2', false)]).toEqual([6, 12]);
    expect(level('Glass Shank', 'LocalIncreasedCriticalStrikeChance2', true)).toBe(8);
  });

  it('shows the mods of Eagle Spire and Grim Scratch in the order and the colours of the game', () => {
    const shown = (base: string, itemLevel: number, explicits: TooltipItemMod[], advanced: boolean) =>
      buildTooltip({ kind: 'item', base: id(base), items, mods, descriptions, itemLevel, explicits, advanced, rarity: 'rare' }, data)
        .sections.at(-1)!.map((line) => line.filter((span) => span.edge === undefined));
    const words = (lines: { text: string }[][]) => lines.map((line) => line.map((span) => span.text).join(''));
    const spire: TooltipItemMod[] = [
      { id: 'IncreasedManaTwoHandWeapon4', values: [91] },
      { id: 'MoreSpellDamageOnTwoHandWeapon3', values: [48] },
      { id: 'SpellDamageGainedAsColdTwoHand4', values: [46], desecrated: true },
      { id: 'LifeGainedFromEnemyDeath1', values: [4], fractured: true },
      { id: 'ManaRegenerationTwoHand4', values: [74] },
      { id: 'SpellCriticalStrikeChanceTwoHand3', values: [68], crafted: true },
    ];
    const normal = shown('Roaring Staff', 53, spire, false);

    expect(words(normal)).toEqual([
      'Gain 4 Life per enemy killed',
      '48% more Spell Damage',
      '+91 to maximum Mana',
      '74% increased Mana Regeneration Rate',
      'Gain 46% of Damage as Extra Cold Damage',
      '68% increased Critical Hit Chance for Spells',
    ]);
    // As measured on its screenshot: #a39261, #8888ff and #b9dbf2, a shade off by the screenshot.
    expect(normal.map((line) => data.colours[line[0]!.colour])).toEqual(['#a29162', '#8888ff', '#8888ff', '#8888ff', '#8888ff', '#b8daf2']);
    expect(words(shown('Roaring Staff', 53, spire, true)).map((line) => line.replace(/\u2014/g, '-'))).toEqual([
      '+91(69-108) to maximum Mana',
      '48(44-50)% more Spell Damage',
      'Gain 46(43-48)% of Damage as Extra Cold Damage',
      'Gain 4(4-6) Life per enemy killed',
      '74(60-74)% increased Mana Regeneration Rate',
      '68(60-69)% increased Critical Hit Chance for Spells',
    ]);
    expect(words(shown('Bone Wand', 8, [
      { id: 'IncreasedMana1', values: [12] },
      { id: 'Intelligence1', values: [5] },
      { id: 'ManaRegeneration1', values: [16] },
      { id: 'GlobalPhysicalSpellGemsLevelWeaponPrefix1', values: [1] },
      { id: 'SpellDamageGainedAsFire2', values: [16], fractured: true },
    ], false))).toEqual(['Gain 16% of Damage as Extra Fire Damage', '+12 to maximum Mana', '+5 to Intelligence', '16% increased Mana Regeneration Rate', '+1 to Level of all Physical Spell Skills']);
  });

  it("shows Adonia's Ego in the advanced view, who made it before its class", () => {
    const rolled = (id: string, ...values: number[]) => ({ id, values: values.length > 0 ? values : mods[id]!.rolls.map((roll) => roll.max) });
    const ego: ItemInstance = {
      base: id('Siphoning Wand'), unique: "Adonia's Ego", rarity: 'unique', sockets: [],
      explicits: [
        rolled('UniqueGrantsElementalPowerSkill'), rolled('UniqueIncreasedMana52', 112), rolled('UniqueGlobalSpellGemsLevel2'),
        rolled('UniqueIncreasedCastSpeed17', 24), rolled('UniqueElementalResistancesPerPowerCharge1'),
      ],
    };
    const { title, subtitle, sections } = buildTooltip({
      ...itemInstanceInput({ items, augments: {}, mods, descriptions }, ego)!,
      itemLevel: 81, advanced: true, grantedSkills: [{ gem: 'Metadata/Items/Gems/SkillGemPowerSiphon', level: 18 }], character: { level: 60, str: 99, dex: 99, int: 99 },
    }, data);
    const words = (line: Line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join('').trim();

    expect([words(title), words(subtitle!)]).toEqual(["Adonia's Ego", 'Siphoning Wand']);
    // The game has a line more, "+0(-1-+1) to Maximum Power Charges" of UniqueMaximumPowerChargesWand_1: ours shows none at 0.
    expect(sections.map((section) => section.map(words))).toEqual([
      ['Ezomyte Wand: Item Level 81', 'Requires: Level 65, 23 Int'],
      ['Grants Skill: Level 18 Power Siphon', 'Grants Skill: Pinnacle of Power'],
      ['+112(100-150) to maximum Mana', '+3 to Level of all Spell Skills', '24(15-30)% increased Cast Speed', '-10% to all Elemental Resistances per Power Charge'],
      ['Adonia rose with eyes afire, emanating a ghastly aura, and', 'broke off a carving from the wall of the Throne Room.', '"You think me powerless without my wand? Insult me again!"'],
    ]);
    expect(sections[0]![1]!.filter((span) => span.colour === 'unmet').map((span) => span.text)).toEqual(['65']);
  });

  /** The bands of an advanced view, each as its art, the edge it is at, the line it starts at and how many it is behind. */
  const bands = (section: Line[]) => section.flatMap((line, i) => line.flatMap(({ band, edge = 'both', lines = 1 }) => (band === undefined ? [] : [`${band.split('/').at(-1)} ${edge} ${i}+${lines}`])));

  it('shows Blight Strap, a desecrated modifier of the Genesis Tree in purple under a green gem', () => {
    const base = items[id('Ornate Belt')]!;
    const belt = (advanced: boolean) => buildTooltip({
      kind: 'item', base: id('Ornate Belt'), items, title: 'Blight Strap', mods, descriptions, rarity: 'rare', itemLevel: 86, advanced, character: { level: 50, str: 1, dex: 1, int: 1 },
      bones: [{ itemClasses: [base.itemClass!], tag: 'breach_desecration' }],
      implicits: base.implicits.map((mod) => ({ id: mod, values: mods[mod]!.rolls.map((roll) => roll.min) })),
      explicits: [
        { id: 'GenesisTreeBeltMinionsGiganticRevivedRecently', desecrated: true }, { id: 'IncreasedMana9', values: [118] }, { id: 'BeltIncreasedCharmDuration4', values: [26] },
        { id: 'LightningResist7', values: [39] }, { id: 'Strength8', values: [31] }, { id: 'LifeRegeneration9', values: [1452] },
      ],
    }, data);
    const { symbol, sections } = belt(true);
    const words = (line: Line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join('');
    const marks = sections[2]!.map((line) => line.filter((span) => span.edge !== undefined && span.band === undefined));

    expect(symbol).toBe(data.art.item!.desecratedSymbol);
    expect(sections[0]!.map(words)).toEqual(['Belt: Item Level 86', 'Requires: Level 59']);
    // The game has "Unscalable Value" after the third (#101).
    expect(sections[2]!.map(words)).toEqual([
      '+118(105-124) to maximum Mana', '26(22-27)% increased Charm Effect Duration', 'Your Minions are Gigantic if they have Revived Recently',
      '+39(36-40)% to Lightning Resistance', '+31(31-33) to Strength', '24.2(23.1-29) Life Regeneration per second',
    ]);
    expect(marks.map((line) => line.map((span) => span.text).join(' '))).toEqual(['Prefix T1', 'T2', 'T1', 'Suffix T2', 'T2', 'T1']);
    // 170, 170, 170 and 209, 115, 204 on its screenshot.
    expect(marks.map((line) => data.colours[line.at(-1)!.colour] ?? line.at(-1)!.colour)).toEqual(['#aaaaaa', '#aaaaaa', '#d073cb', '#aaaaaa', '#aaaaaa', '#aaaaaa']);
    // One band for a group at the left, one for a modifier at the right.
    expect(bands(sections[1]!)).toEqual(['HoverModBg left 0+2', 'HoverModBg right 0+1', 'HoverModBg right 1+1']);
    expect(bands(sections[2]!)).toEqual([
      'HoverModBg left 0+3', 'HoverModBg right 0+1', 'HoverModBg right 1+1', 'HoverModBgBreach both 2+1',
      'HoverModBg left 3+3', 'HoverModBg right 3+1', 'HoverModBg right 4+1', 'HoverModBg right 5+1',
    ]);
    expect(belt(false).sections.flatMap(bands)).toEqual(['HoverModBgBreach both 5+1']);
  });

  it('shows Armageddon Fang, whose every modifier is desecrated: one green band and one tier for the one of two lines', () => {
    const known: AssembleData & ItemInstanceData = { items, augments: {}, mods, descriptions };
    // Usual modifiers of the sword, revealed by a desecration that corrupted it.
    const sword = assembleItem(known, {
      base: id('Ancestral Sword'), rarity: 'rare', itemLevel: 80, quality: 20, corrupted: true, implicits: [{ id: 'SwordImplicitAncestralBoostedBuriedBlades1', values: mods.SwordImplicitAncestralBoostedBuriedBlades1!.rolls.map((roll) => roll.max) }],
      explicits: [
        { id: 'LocalAddedFireDamageTwoHand4', values: [19, 29] }, { id: 'LocalIncreasedPhysicalDamagePercentAndAccuracyRating5', values: [50, 119] }, { id: 'LocalAddedPhysicalDamageTwoHand2', values: [5, 13] },
        { id: 'LifeLeechLocal3', values: [722] }, { id: 'LocalIncreasedAttackSpeed4', values: [15] }, { id: 'LifeGainedFromEnemyDeath7', values: [65] },
      ].map((mod) => ({ ...mod, desecrated: true })),
    });
    const shown = (advanced: boolean) => buildTooltip({ ...itemInstanceInput(known, sword)!, itemLevel: 80, advanced, character: { level: 60, str: 90, dex: 99, int: 99 } }, data);
    const { symbol, sections } = shown(true);
    const words = (line: Line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join('');
    const marks = sections[3]!.map((line) => line.filter((span) => span.edge !== undefined && span.band === undefined).map(({ text, lines = 1 }) => `${text}+${lines}`).join(' '));

    expect(symbol).toBe(data.art.item!.desecratedSymbol);
    expect(sections.map((section) => section.map(words))).toEqual([
      ['Two Hand Sword: Item Level 80', 'Quality: +20%', 'Physical Damage: 115-221', 'Fire Damage: 19-29', 'Critical Hit Chance: 5.00%', 'Attacks per Second: 1.44'],
      ['Requires: Level 76, 98 Str, 70 Dex'],
      ['Buried Blades are Ancestrally Boosted'],
      [
        'Adds 19(17-25) to 29(27-39) Fire Damage', '50(45-54)% increased Physical Damage', '+119(98-123) to Accuracy Rating', 'Adds 5(5-8) to 13(9-14) Physical Damage',
        'Leeches 7.22(7-7.9)% of Physical Damage as Life', '15(14-16)% increased Attack Speed', 'Gain 65(54-68) Life per enemy killed',
      ],
      ['Corrupted'],
    ]);
    expect(marks).toEqual(['Prefix+1 T7+1', 'T4+2', '', 'T8+1', 'Suffix+1 T3+1', 'T5+1', 'T2+1']);
    expect(bands(sections[3]!)).toEqual([
      'HoverModBg left 0+4', 'HoverModBgAbyss both 0+1', 'HoverModBgAbyss both 1+2', 'HoverModBgAbyss both 3+1',
      'HoverModBg left 4+3', 'HoverModBgAbyss both 4+1', 'HoverModBgAbyss both 5+1', 'HoverModBgAbyss both 6+1',
    ]);
    // In the usual view a band for each line, as the game's market has it.
    expect(bands(shown(false).sections[3]!)).toEqual([0, 1, 2, 3, 4, 5, 6].map((line) => `HoverModBgAbyss both ${line}+1`));
  });

  describe('a Vaal unique', () => {
    /** The spans of a line at the edge, as their text, and the line's own words. */
    const words = (line: Line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join('');
    const marks = (section: Line[]) => section.map((line) => line.filter((span) => span.edge !== undefined && span.band === undefined).map((span) => span.text).join(' '));
    const own = (id: string, ...values: number[]) => ({ id, values });
    const tether: UniqueDefinition = {
      unique: 'Soul Tether',
      base: 'Metadata/Items/Belts/FourBelt4',
      implicits: [{ id: 'BeltImplicitIncreasedCharmDuration1' }, { id: 'BeltImplicitCharmSlots3', rolls: [[1, 2]] }],
      explicits: ['UniqueIncreasedEnergyShield2', 'UniqueIntelligence11', 'UniqueLoseEnergyShieldPerSecond1', 'UniqueLifeLeechExcessToEnergyShield1'].map((id) => ({ id })),
    };
    const rule: UniqueDefinition = {
      unique: "Atziri's Rule",
      base: 'Metadata/Items/Weapons/TwoHandWeapons/Staves/FourStaffUnique3',
      explicits: ['UniqueMaximumLifeIncrease8', 'UniqueGlobalCorruptedSpellSkillLevel1', 'UniqueIncreasedCastSpeed20', 'UniqueIntelligence11', 'UniqueSpellsThatCostLifeGainDamageAsExtraPhys1'].map((id) => ({ id })),
    };

    /** The unique as the game shows it: its tooltip in both views. */
    function shown(definition: UniqueDefinition, parts: ItemParts, extra: object = {}): { usual: Tooltip; advanced: Tooltip } {
      const known: AssembleData & ItemInstanceData = { items, augments: {}, mods, descriptions, uniques: [definition] };
      const item = assembleItem(known, { unique: definition.unique, ...parts }, { onLegacyValue: () => undefined });
      const tooltip = (advanced: boolean) => buildTooltip({ ...itemInstanceInput(known, item)!, ...extra, advanced }, data);

      return { usual: tooltip(false), advanced: tooltip(true) };
    }

    const flavour = ['Vaal bloodpriests were among the earliest intellectuals on record.', 'It was they who found that a newly freed soul would', 'desperately cling to any other source of life.'];
    const loss = own('UniqueLoseEnergyShieldPerSecond1', 300);
    const excess = own('UniqueLifeLeechExcessToEnergyShield1', 1);

    it('shows Soul Tether with the mask, changed by no orb and not corrupted', () => {
      const { usual, advanced } = shown(tether, {
        itemLevel: 70, implicits: [own('BeltImplicitIncreasedCharmDuration1', 19), own('BeltImplicitCharmSlots3', 1)],
        explicits: [own('UniqueIncreasedEnergyShield2', 60), own('UniqueIntelligence11', 23), loss, excess],
      });

      expect([usual.symbol, advanced.symbol]).toEqual([data.art.item!.vaalSymbol, data.art.item!.vaalSymbol]);
      expect(usual.sections.map((section) => section.map(words))).toEqual([
        ['Vaal Belt', 'Requires: Level 20'],
        ['19% increased Charm Effect Duration', 'Has 1 Charm Slot'],
        ['+60 to maximum Energy Shield', '+23 to Intelligence', 'You lose 5% of maximum Energy Shield per second', 'Excess Life Recovery from Leech is applied to Energy Shield'],
        flavour,
      ]);
      expect(advanced.sections[0]!.map(words)).toEqual(['Vaal Belt: Item Level 70', 'Requires: Level 20']);
      expect(marks(advanced.sections[2]!)).toEqual(['Unique U', 'U', 'U', 'U']);
    });

    it('shows Soul Tether changed by a Vaal Cultivation Orb: the new modifier white and last, in its place and with a red V in the advanced view', () => {
      const { usual, advanced } = shown(tether, {
        itemLevel: 53, corrupted: true, implicits: [own('BeltImplicitIncreasedCharmDuration1', 18), own('BeltImplicitCharmSlots3', 2)],
        explicits: [own('UniqueIncreasedEnergyShield2', 49), own('UniqueMutatedVaalEnergyShieldRecoveryRate', 11), loss, excess],
      });
      const line = usual.sections[2]!.at(-1)!;

      expect(usual.sections.map((section) => section.map(words))).toEqual([
        ['Vaal Belt', 'Requires: Level 20'],
        ['18% increased Charm Effect Duration', 'Has 2 Charm Slots'],
        ['+49 to maximum Energy Shield', 'You lose 5% of maximum Energy Shield per second', 'Excess Life Recovery from Leech is applied to Energy Shield', '11% increased Energy Shield Recovery rate'],
        ['Corrupted'],
        flavour,
      ]);
      expect([...new Set(line.map((span) => span.colour))]).toEqual(['#ffffff']);
      // The game has "Unscalable Value" after the last of them (#101).
      expect(advanced.sections.slice(1, 3).map((section) => section.map(words))).toEqual([
        ['18(15-20)% increased Charm Effect Duration', 'Has 2(1-2) Charm Slots'],
        ['+49(40-60) to maximum Energy Shield', '11(10-15)% increased Energy Shield Recovery rate', 'You lose 5% of maximum Energy Shield per second', 'Excess Life Recovery from Leech is applied to Energy Shield'],
      ]);
      expect(marks(advanced.sections[2]!)).toEqual(['Unique U', 'V', 'U', 'U']);
      expect(data.colours[advanced.sections[2]![1]!.find((span) => span.text === 'V')!.colour]).toBe('#ad3340');
      expect(bands(advanced.sections[2]!)).toEqual(['HoverModBg left 0+4', 'HoverModBg right 0+1', 'HoverModBg right 1+1', 'HoverModBg right 2+1', 'HoverModBg right 3+1']);
    });

    it('shows Soul Tether whose first two modifiers were replaced: both Vaal ones before its own', () => {
      const { usual } = shown(tether, {
        corrupted: true, implicits: [own('BeltImplicitIncreasedCharmDuration1', 20), own('BeltImplicitCharmSlots3', 2)],
        // 173 a minute is 2.88 a second.
        explicits: [own('UniqueMutatedVaalEnergyShieldRecoveryRate', 15), own('UniqueMutatedVaalLifeDegenerationPercentGracePeriod', 173), loss, excess],
      });

      expect(usual.sections[2]!.map((line) => [words(line), line[0]!.colour])).toEqual([
        ['15% increased Energy Shield Recovery rate', '#ffffff'],
        ['Lose 2.88% of maximum Life per second', '#ffffff'],
        ['You lose 5% of maximum Energy Shield per second', TOOLTIP_COLOURS.itemMods],
        ['Excess Life Recovery from Leech is applied to Energy Shield', TOOLTIP_COLOURS.itemMods],
      ]);
    });

    it("shows Atziri's Rule, corrupted, with values outside the ranges it shows (#156)", () => {
      const { usual, advanced } = shown(rule, {
        itemLevel: 79, quality: 20, corrupted: true,
        explicits: [own('UniqueMaximumLifeIncrease8', 9), own('UniqueGlobalCorruptedSpellSkillLevel1', 2), own('UniqueIncreasedCastSpeed20', 11), own('UniqueIntelligence11', 25), own('UniqueSpellsThatCostLifeGainDamageAsExtraPhys1', 71)],
      }, { grantedSkills: [{ gem: 'Metadata/Items/Gems/SkillGemMirrorOfRefraction', level: 17 }] });

      expect(advanced.symbol).toBe(data.art.item!.vaalSymbol);
      expect(usual.sections.map((section) => section.map(words))).toEqual([
        ['Vaal Staff', 'Quality: +20%'],
        ['Requires: Level 70, 114 Int'],
        [' Grants Skill: Level 17 Mirror of Refraction'],
        ['9% increased maximum Life', '+2 to Level of all Corrupted Spell Skill Gems', '11% increased Cast Speed', '+25 to Intelligence', 'Spells which cost Life Gain 71% of Damage as Extra Physical Damage'],
        ['Corrupted'],
        ['Bow before her... or suffer the most gruelling death imaginable.'],
      ]);
      expect(advanced.sections[3]!.map(words)).toEqual([
        '9(10-20)% increased maximum Life', '+2(3-5) to Level of all Corrupted Spell Skill Gems', '11(10-20)% increased Cast Speed', '+25(20-30) to Intelligence',
        'Spells which cost Life Gain 71(80-120)% of Damage as Extra Physical Damage',
      ]);
      expect(marks(advanced.sections[3]!)).toEqual(['Unique U', 'U', 'U', 'U', 'U']);
    });
  });

  it("shows Temporalis under Hinekora's Lock, its eye and text after the flavour text", () => {
    const { symbol, sections } = buildTooltip({
      kind: 'item', base: id('Silk Robe'), unique: 'Temporalis', items, mods, descriptions, quality: 30, hinekorasLock: true,
      explicits: [{ id: 'UniqueLocalIncreasedEnergyShield9', values: [124] }, { id: 'UniqueAllResistances1', values: [13] }],
    }, data);
    const words = (line: Line) => line.map((span) => span.text).join('');

    expect(symbol).toBeUndefined();
    // Without the lines of its augments, its recoup and its cooldown ("-2.00 seconds", #157), which the test leaves out.
    expect(sections.map((section) => section.map(words))).toEqual([
      ['Body Armour', 'Quality: +30%', 'Energy Shield: 244'],
      ['Requires: Level 64, 37 Int'],
      ['+124 to maximum Energy Shield', '+13% to all Elemental Resistances'],
      ['The final element the tale-women', 'mastered was Time itself.'],
      ['', "Hinekora's Lock allows you to forsee the result of the next Currency Item used on this item. The Lock is removed when this item is modified."],
    ]);
    expect(sections.at(-1)![0]![0]!.image).toBe(data.art.item!.hinekorasLock);
  });

  it('knows a desecrated modifier of the Genesis Tree by the tag of an Altered Collarbone', () => {
    const desecrated = Object.entries(mods).filter(([, mod]) => mod.domainId === 28);
    const purple = desecrated.filter(([, mod]) => mod.spawnWeights.some(({ tag, weight }) => tag === 'breach_desecration' && weight > 0)).map(([id]) => id);

    expect(purple.length).toBeGreaterThan(0);
    expect(purple.filter((id) => !id.startsWith('GenesisTree'))).toEqual([]);
  });

  it('shows a magic cuirass in the advanced view, the lines of one modifier in the order of the descriptions', () => {
    // Shelled Soldier Cuirass of Corundum Skin: the modifier has its percentage before its flat armour, the game shows them the other way.
    const { title, sections } = buildTooltip({
      kind: 'item', base: id('Soldier Cuirass'), items, mods, descriptions, itemLevel: 68, advanced: true, rarity: 'magic', character: { level: 1, str: 1, dex: 1, int: 1 },
      explicits: [{ id: 'LocalIncreasedArmourAndBase5', values: [37, 68] }, { id: 'StunThreshold9', values: [225] }],
    }, data);
    const words = (section: Line[]) => section.map((line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join(''));
    const marks = (section: Line[]) => section.map((line) => line.filter((span) => span.edge !== undefined).map((span) => span.text).join(' '));

    expect(words(sections[0]!)).toEqual(['Body Armour: Item Level 68', 'Armour: 773']);
    expect(words(sections[1]!)).toEqual(['Requires: Level 65, 121 Str']);
    // Both numbers above the character's, in red; the armour its mods raise in blue.
    expect(sections[1]![0]!.filter((span) => span.colour === 'unmet').map((span) => span.text)).toEqual(['65', '121']);
    expect(sections[0]![1]!.at(-1)).toEqual({ text: '773', colour: 'augmented' });
    expect(title.map((span) => span.text).join('')).toBe('Shelled Soldier Cuirass of Corundum Skin');
    expect(words(sections[2]!)).toEqual(['+68(58-75) to Armour', '37(33-38)% increased Armour', '+225(207-253) to Stun Threshold']);
    expect(marks(sections[2]!).map((mark) => mark.trim())).toEqual(['Prefix  T2', '', 'Suffix  T2']);
    // The first modifier's two lines have one band at each end and the tier level with their middle.
    expect(bands(sections[2]!)).toEqual(['HoverModBg left 0+2', 'HoverModBg right 0+2', 'HoverModBg left 2+1', 'HoverModBg right 2+1']);
    expect(sections[2]![0]!.find((span) => span.text === 'T2')!.lines).toBe(2);
  });

  describe("a Martial Artist's gloves, turned into Fists of Stone while worn", () => {
    const character = { level: 97, str: 50, dex: 100, int: 100 };
    const uniques: UniqueDefinition[] = [
      {
        unique: 'Lochtonial Caress', base: 'Metadata/Items/Armours/Gloves/FourGlovesStr3',
        explicits: ['UniqueIncreasedSkillSpeed1', 'UniqueLocalIncreasedPhysicalDamageReductionRating3', 'UniqueIncreasedLife9', 'UniqueMaximumManaIncrease3', 'UniqueShareChargesWithAllies1'].map((id) => ({ id })),
      },
      {
        unique: "Maligaro's Virtuosity", base: 'Metadata/Items/Armours/Gloves/FourGlovesDex6',
        explicits: ['UniqueLocalIncreasedEvasionRatingPercent12', 'UniqueCriticalStrikeChance5', 'UniqueIncreasedAttackSpeed3', 'UniqueDexterity19', 'UniqueCriticalStrikesCannotBeRerolled1', 'UniqueCriticalStrikeMultiplierOverride1'].map((id) => ({ id })),
      },
    ];
    const known = (): AssembleData & ItemInstanceData => ({ items, augments: {}, mods, descriptions, uniques, modSources: stonefistSources(mods) });
    const worn = (parts: ItemParts) => {
      const { title, subtitle, sections } = buildTooltip({ ...itemInstanceInput(known(), assembleItem(known(), parts))!, character }, data);

      return { names: [title, subtitle!].map((line) => line.map((span) => span.text).join('')), sections: sections.map((section) => section.map((line) => line.map((span) => span.text).join(''))), lines: sections };
    };
    const value = (id: string, ...values: number[]) => ({ id: `HandWraps${id}`, values });

    it("Maligaro's Virtuosity: its defences by the character's level, no requirement, \"Unmodifiable\"", () => {
      const { names, sections, lines } = worn({
        unique: "Maligaro's Virtuosity", base: id('Fists of Stone'), quality: 20,
        explicits: [
          value('UniqueLocalIncreasedEvasionRatingPercent12', 12), value('UniqueCriticalStrikeChance5', 29), value('UniqueIncreasedAttackSpeed3', 10),
          value('UniqueDexterity19', 51), value('UniqueCriticalStrikeMultiplierOverride1', 30),
        ],
      });

      expect(names).toEqual(["Maligaro's Virtuosity", 'Fists of Stone']);
      // Its "Destroys all Augment Sockets on the item to create a Jewel Socket", of Cadigan's Epiphany, aside.
      expect(sections).toEqual([
        ['Gloves', 'Quality: +20%', 'Evasion Rating: 174', 'Energy Shield: 58'],
        ['Has +3 to Evasion Rating per 2 player levels', 'Has +1 to maximum Energy Shield per 2 player levels'],
        [
          '12% more Global Evasion Rating and Energy Shield', '29% increased Critical Damage Bonus', '10% chance to gain Onslaught for 4 seconds on Hit',
          'Critical Hit chance for Attacks is 30%', '+51% Surpassing chance to fire an additional Projectile',
        ],
        ['Unmodifiable'],
      ]);
      expect(lines.at(-1)![0]![0]!.colour).toBe('magic');
    });

    it('shows the same from the records of the item alone', () => {
      const item = assembleItem(known(), { unique: 'Lochtonial Caress', base: id('Fists of Stone') });
      const shown = (from: ItemInstanceData) => [false, true].map((advanced) => buildTooltip({ ...itemInstanceInput(from, item)!, character, advanced }, data));

      expect(shown(instanceData(known(), [item]))).toEqual(shown(known()));
    });

    it('Lochtonial Caress: a modifier of the gloves counts in its defences', () => {
      expect(worn({
        unique: 'Lochtonial Caress', base: id('Fists of Stone'),
        explicits: [value('UniqueIncreasedSkillSpeed1', 15), value('UniqueIncreasedLife9', -9), value('UniqueShareChargesWithAllies1', 8, 9, 10)],
      }).sections).toEqual([
        ['Gloves', 'Evasion Rating: 194', 'Energy Shield: 97'],
        ['Has +3 to Evasion Rating per 2 player levels', 'Has +1 to maximum Energy Shield per 2 player levels'],
        [
          'Has +1 to Evasion Rating per 2 player levels', 'Has +1 to maximum Energy Shield per 2 player levels', '9% less damage taken while on Low Life', '15% increased Attack Speed', 'Cannot Leech Mana',
          '9% chance to grant a Endurance Charge to Allies in your Presence on Hit', '8% chance to grant a Frenzy Charge to Allies in your Presence on Hit', '10% chance to grant a Power Charge to Allies in your Presence on Hit',
        ],
        ['Unmodifiable'],
      ]);
    });
  });

  describe('jewels, as the market of the game shows them', () => {
    const ELDRITCH_BATTERY = 57513;
    const KEYSTONE = 'local_unique_jewel_disconnected_passives_can_be_allocated_around_keystone_hash';
    /** A mod at the values given by stat, the others as the mod has them. */
    const rolled = (id: string, values: Record<string, number> = {}) => ({ id, values: mods[id]!.rolls.map((roll) => values[roll.stat] ?? roll.max) });
    const jewel = (base: string, explicits: ReturnType<typeof rolled>[], unique?: string): ItemInstance => ({
      base: id(base), rarity: unique === undefined ? 'rare' : 'unique', ...(unique !== undefined && { unique }), sockets: [], explicits,
    });
    const known = (): ItemInstanceData => ({ items, augments: {}, mods, descriptions, passives: { [ELDRITCH_BATTERY]: { name: 'Eldritch Battery' } } });
    const tooltip = (item: ItemInstance, more: { itemLevel?: number; advanced?: boolean } = {}) => buildTooltip({ ...itemInstanceInput(known(), item)!, ...more }, data);
    const words = (lines: Line[]) => lines.map((line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join(''));

    const fromNothing = () => jewel('Diamond', [rolled('JewelUniqueAllocateDisconnectedPassivesAroundKeystone', { [KEYSTONE]: ELDRITCH_BATTERY })], 'From Nothing');
    const tragedy = () => jewel('Timeless Jewel', [
      rolled('UniqueJewelAlternateTreeInRadiusKalguur', { local_unique_jewel_alternate_tree_seed: 2241, local_unique_jewel_alternate_tree_keystone: 2 }),
    ], 'Heroic Tragedy');
    const metamorphosis = () => jewel('Diamond', [
      rolled('JewelRingRadiusValuesUnique__1'), rolled('JewelUniqueAllocateDisconnectedPassives'), rolled('UniqueAllResistances12'),
    ], 'Controlled Metamorphosis');
    const maelstrom = () => jewel('Time-Lost Ruby', [
      { id: 'JewelRadiusPlantDamage', values: [1] }, rolled('JewelRadiusLargeSize'),
      { id: 'JewelRadiusWarcryCooldown', values: [4] }, { id: 'JewelRadiusWarcrySpeed', values: [2] },
    ]);

    it('From Nothing: its limit, its size and its keystone, a link', () => {
      const { sections } = tooltip(fromNothing());

      expect(words(sections[0]!)).toEqual(['Jewel', 'Limited to: 1', 'Radius: Small']);
      expect(words(sections[1]!)).toEqual(['Passives in Radius of Eldritch Battery can be Allocated', 'without being connected to your tree']);
      expect(sections[1]![0]![1]).toEqual({ text: 'Eldritch Battery', colour: 'magic', underline: true, passive: ELDRITCH_BATTERY });
      expect(words(tooltip(fromNothing(), { itemLevel: 81, advanced: true }).sections[0]!)).toEqual(['Jewel: Item Level 81', 'Limited to: 1', 'Radius: Small']);
    });

    it('Heroic Tragedy: the one limit of the Historic jewels, and the values it rolled', () => {
      const { sections } = tooltip(tragedy());

      expect(words(sections[0]!)).toEqual(['Kalguuran Jewel', 'Limited to: 1 Historic', 'Radius: Very Large']);
      expect(words(sections[1]!)).toEqual(['Remembrancing 2241 songworthy deeds by the line of Medved', 'Passives in radius are Conquered by the Kalguur', 'Historic']);
    });

    it('Controlled Metamorphosis: a variable size, in the colour of its mods', () => {
      const { sections } = tooltip(metamorphosis());

      expect(words(sections[0]!)).toEqual(['Jewel', 'Limited to: 1', 'Radius: Variable']);
      expect(sections[0]!.map((line) => data.colours[line.at(-1)!.colour])).toEqual([data.colours.default, data.colours.valuedefault, data.colours.magic]);
      expect(words(sections[1]!)).toEqual([
        'Only affects Passives in Massive Ring', 'Passives in Radius can be Allocated without being connected to your tree', '-5% to all Elemental Resistances',
      ]);
    });

    it('a Time-Lost Ruby: the size it is upgraded to, and whom its mods give their stats', () => {
      const { sections } = tooltip(maelstrom());

      expect(words(sections[0]!)).toEqual(['Jewel', 'Radius: Large']);
      expect(words(sections[1]!)).toEqual([
        'Small Passive Skills in Radius also grant 2% increased Warcry Speed',
        'Small Passive Skills in Radius also grant 1% increased Damage with Plant Skills',
        'Upgrades Radius to Large',
        '25% reduced Effect of Small Passive Skills in Radius',
        'Notable Passive Skills in Radius also grant 4% increased Warcry Cooldown Recovery Rate',
      ]);
      expect(words(tooltip(maelstrom(), { itemLevel: 67, advanced: true }).sections[1]!)).toEqual([
        'Small Passive Skills in Radius also grant 1(1-2)% increased Damage with Plant Skills',
        'Upgrades Radius to Large',
        '25% reduced Effect of Small Passive Skills in Radius',
        'Notable Passive Skills in Radius also grant 4(4-6)% increased Warcry Cooldown Recovery Rate',
        'Small Passive Skills in Radius also grant 2(2-3)% increased Warcry Speed',
      ]);
    });

    it("a Time-Lost Ruby with the notable passives' lines first", () => {
      // Its suffixes listed first: the game's own order of its mods is not seen, and Alt shows its small prefix first.
      const splinter = jewel('Time-Lost Ruby', [
        { id: 'JewelRadiusCriticalDamage', values: [9] }, { id: 'JewelRadiusRagewhenHit', values: [1] },
        { id: 'JewelRadiusPlantDamage', values: [1] }, { id: 'JewelRadiusPresenceRadius', values: [12] },
      ]);

      expect(words(tooltip(splinter).sections[0]!)).toEqual(['Jewel', 'Radius: Small']);
      expect(words(tooltip(splinter).sections[1]!)).toEqual([
        'Notable Passive Skills in Radius also grant 9% increased Critical Damage Bonus',
        'Notable Passive Skills in Radius also grant 12% increased Presence Area of Effect',
        'Notable Passive Skills in Radius also grant Gain 1 Rage when Hit by an Enemy',
        'Small Passive Skills in Radius also grant 1% increased Damage with Plant Skills',
      ]);
      expect(words(tooltip(splinter, { itemLevel: 77, advanced: true }).sections[1]!)).toEqual([
        'Small Passive Skills in Radius also grant 1(1-2)% increased Damage with Plant Skills',
        'Notable Passive Skills in Radius also grant 12(8-12)% increased Presence Area of Effect',
        'Notable Passive Skills in Radius also grant 9(6-9)% increased Critical Damage Bonus',
        'Notable Passive Skills in Radius also grant Gain 1(1-2) Rage when Hit by an Enemy',
      ]);
    });

    it('Undying Hate: the shared limit, and the values it rolled', () => {
      const { sections } = tooltip(jewel('Timeless Jewel', [
        rolled('UniqueJewelAlternateTreeInRadiusAbyssal', { local_unique_jewel_alternate_tree_seed: 30169, local_unique_jewel_alternate_tree_keystone: 2 }),
      ], 'Undying Hate'));

      expect(words(sections[0]!)).toEqual(['Jewel', 'Limited to: 1 Historic', 'Radius: Very Large']);
      expect(words(sections[1]!)).toEqual([
        'Glorifying the defilement of 30169 souls in tribute to Kulemak', 'Passives in radius are Conquered by the Abyssals', 'Desecration makes this item unstable', 'Historic',
      ]);
      expect(words(sections.at(-1)!).slice(1)).toEqual(['Can be Desecrated 4 Times.', 'Item becomes Unstable when Desecrated']);
    });

    it('a corrupted Undying Hate: the desecrations it can no longer have stay on it, in both views', () => {
      const hate = { ...jewel('Timeless Jewel', [
        rolled('UniqueJewelAlternateTreeInRadiusAbyssal', { local_unique_jewel_alternate_tree_seed: 3068, local_unique_jewel_alternate_tree_keystone: 3 }),
      ], 'Undying Hate'), corrupted: true };
      const rest = [
        ['Corrupted'],
        ['They believed themselves driven by necessity,', 'but that desperation made them monstrous.'],
        ['Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.', 'Can be Desecrated 4 Times.', 'Item becomes Unstable when Desecrated'],
      ];

      expect(tooltip(hate).sections.map(words)).toEqual([
        ['Jewel', 'Limited to: 1 Historic', 'Radius: Very Large'],
        ['Glorifying the defilement of 3068 souls in tribute to Kurgal', 'Passives in radius are Conquered by the Abyssals', 'Desecration makes this item unstable', 'Historic'],
        ...rest,
      ]);

      const advanced = tooltip(hate, { itemLevel: 86, advanced: true }).sections.map(words);

      // Its own mod's lines differ from the game's in the advanced view: the order, the ranges (#127), "Unscalable Value" (#101).
      expect([advanced[0], ...advanced.slice(2)]).toEqual([['Jewel: Item Level 86', 'Limited to: 1 Historic', 'Radius: Very Large'], ...rest]);
    });

    it('Undying Hate desecrated three times: those mods under "Historic", one desecration left', () => {
      const hate = jewel('Timeless Jewel', [
        rolled('UniqueJewelAlternateTreeInRadiusAbyssal', { local_unique_jewel_alternate_tree_seed: 27562, local_unique_jewel_alternate_tree_keystone: 4 }),
        { id: 'HistoricAbyssJewelAttributesGrantExtraTribute', values: [2] }, { id: 'HistoricAbyssJewelSmallGrantManaRegenerationRateIncrease', values: [2] },
        { id: 'HistoricAbyssJewelNotableOverride1', values: [9390] },
      ], 'Undying Hate');
      const { sections } = buildTooltip(itemInstanceInput({ ...known(), passives: { 9390: { name: 'Calloused Marrow' } } }, hate)!, data);

      expect(words(sections[1]!)).toEqual([
        'Glorifying the defilement of 27562 souls in tribute to Tecrod', 'Passives in radius are Conquered by the Abyssals', 'Desecration makes this item unstable', 'Historic',
        'Conquered Attribute Passive Skills also grant +2 to Tribute', 'Conquered Small Passive Skills also grant 2% increased Mana Regeneration rate',
        'One Conquered Notable Passive Skill becomes Calloused Marrow',
      ]);
      expect(words(sections.at(-1)!)).toEqual([
        'Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.', 'Can be Desecrated 1 Time.', 'Item becomes Unstable when Desecrated',
      ]);
    });

    /** The lines on the green band of a desecrated mod, and the marks at the right edge in green. */
    const inGreen = ({ symbol, sections }: Tooltip) => {
      const lines = sections.flat();
      const { desecratedSymbol, desecratedBand } = data.art.item!;

      return {
        gem: symbol === desecratedSymbol,
        lines: words(lines.filter((line) => line.some((span) => span.band === desecratedBand))),
        marks: lines.flat().filter((span) => span.edge === 'right' && span.colour === TOOLTIP_COLOURS.itemDesecratedMark).map((span) => span.text),
      };
    };

    it('Heart of the Well: every mod of its own is a desecrated one, marked in green', () => {
      const heart = jewel('Diamond', [
        { id: 'UniqueHeartPrefixCullingStrikeThreshold', values: [15] }, { id: 'UniqueHeartPrefixLuckyLightningDamageChancePercent', values: [23] },
        { id: 'UniqueHeartSuffixDebuffTimePassed', values: [4] }, { id: 'UniqueHeartSuffixFasterAilmentDamageForJewel', values: [2] },
      ], 'Heart of the Well');

      expect(inGreen(tooltip(heart))).toEqual({
        gem: true,
        lines: ['Damaging Ailments deal damage 2% faster', '23% chance for Lightning Damage with Hits to be Lucky', '15% increased Culling Strike Threshold', 'Debuffs on you expire 4% faster'],
        marks: [],
      });
      expect(inGreen(tooltip(heart, { advanced: true }))).toEqual({
        gem: true,
        lines: [
          '15(15-25)% increased Culling Strike Threshold', '23(15-25)% chance for Lightning Damage with Hits to be Lucky', 'Debuffs on you expire 4(4-8)% faster', 'Damaging Ailments deal damage 2(2-4)% faster',
        ],
        marks: ['U', 'U', 'U', 'U'],
      });
    });

    it('Undying Hate desecrated four times: those mods alone in green, and no more said of desecration', () => {
      const hate = jewel('Timeless Jewel', [
        rolled('UniqueJewelAlternateTreeInRadiusAbyssal', { local_unique_jewel_alternate_tree_seed: 14544, local_unique_jewel_alternate_tree_keystone: 5 }),
        { id: 'HistoricAbyssJewelAttributesGrantExtraAllAttributes', values: [3] }, { id: 'HistoricAbyssJewelSmallGrantPhysicalDamageIncrease', values: [5] },
        { id: 'HistoricAbyssJewelNotableOverride1', values: [1] }, { id: 'HistoricAbyssJewelNotableOverride2', values: [2] },
      ], 'Undying Hate');
      const passives = { 1: { name: 'Heightened Shadows' }, 2: { name: 'Toll of Agony' } };
      const shown = buildTooltip({ ...itemInstanceInput({ ...known(), passives }, hate)!, advanced: true }, data);

      expect(inGreen(shown)).toEqual({
        gem: true,
        lines: [
          'Conquered Attribute Passive Skills also grant +3(2-3) to all Attributes', 'Conquered Small Passive Skills also grant 5(3-5)% increased Physical damage',
          'One Conquered Notable Passive Skill becomes Heightened Shadows', 'One Conquered Notable Passive Skill becomes Toll of Agony',
        ],
        marks: ['U', 'U', 'U', 'U'],
      });
      expect(words(shown.sections.at(-1)!)).toEqual(['Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.']);
    });

    it('names the notable Undying Hate puts in place of another', () => {
      // Off the tree: tree-extractor's `jewelPassives` have it.
      const passives = { 32578: { name: 'Ephemeral Contact' } };
      const hate = jewel('Timeless Jewel', [{ id: 'HistoricAbyssJewelNotableOverride1', values: [32578] }], 'Undying Hate');

      expect(jewelInfo({ ...known(), passives }, data, hate)!.mods).toEqual([expect.stringContaining('Ephemeral Contact')]);
    });

    it("writes a keystone a jewel gives as its name alone, which tree-core's equipmentOptions reads", () => {
      const lines = (id: string) => jewelInfo(known(), data, jewel('Diamond', [rolled(id)], 'Flesh Crucible'))!.mods;

      expect(lines('UniqueGiantsBlood1')).toEqual(["Giant's Blood"]);
    });

    it('the rest of each: its frame, its names, the colours, "Corrupted", its flavour text and how it is used', () => {
      const USE = 'default Place into an allocated Jewel Socket on the Passive Skill Tree. Right click to remove from the Socket.';
      const whole = (item: ItemInstance, title?: string) => {
        const { title: name, subtitle, header, sections } = buildTooltip({ ...itemInstanceInput(known(), item)!, ...(title !== undefined && { title }) }, data);

        return {
          names: words([name, subtitle!]),
          framed: header === data.frames[item.rarity === 'unique' ? 'Unique' : 'Rare']!.headerDouble,
          // The jewel's rows and its mods are above.
          mods: [...new Set(sections[1]!.flat().map((span) => span.colour))],
          rest: sections.slice(2).flat().map((line) => `${line[0]!.colour} ${line.map((span) => span.text).join('')}`),
        };
      };
      const unique = (item: ItemInstance, ...rest: string[]) =>
        expect(whole(item)).toEqual({ names: [item.unique, items[item.base]!.name], framed: true, mods: ['magic'], rest });

      unique({ ...fromNothing(), corrupted: true }, 'corrupted Corrupted', 'unique They clawed their way up from the agonising depths of nonexistence,', 'unique breathing deep with joy the exquisite light of meaning.', USE);
      unique(tragedy(), 'unique They believed themselves courageous and selfless,', 'unique but that bravery became the doom at their door.', USE);
      unique(metamorphosis(), 'unique Our world was dying, but we chose to survive.', 'unique We broke free from the chains within.', USE);
      unique(
        jewel('Timeless Jewel', [rolled('UniqueJewelAlternateTreeInRadiusAbyssal')], 'Undying Hate'),
        'unique They believed themselves driven by necessity,', 'unique but that desperation made them monstrous.', USE, 'default Can be Desecrated 4 Times.', 'default Item becomes Unstable when Desecrated',
      );
      expect(whole(maelstrom(), 'Maelstr\u00f6m Eye')).toEqual({ names: ['Maelstr\u00f6m Eye', 'Time-Lost Ruby'], framed: true, mods: ['magic'], rest: [USE] });
    });

    it('gives each to the passive tree with its size', () => {
      const size = (item: ItemInstance) => jewelInfo(known(), data, item)?.radius;

      expect([fromNothing(), tragedy(), metamorphosis(), maelstrom()].map(size)).toEqual(['Small', 'Very Large', 'Variable', 'Large']);
      // Its base's own, which its definition does not repeat.
      expect(size(jewel('Time-Lost Diamond', [], 'Against the Darkness'))).toBe('Small');
      expect(size(jewel('Ruby', []))).toBeUndefined();
    });
  });

  it("names the skills Adonia's Ego and Screamcatcher grant, one of a single level without it", () => {
    const named = (base: string, explicits: string[], grantedSkills: TooltipItemGrantedSkill[]) =>
      itemSkillLines({ base: id(base), items, mods, explicits, grantedSkills }, data).map((line) => line.map((span) => span.text).join('').trim());

    expect(named('Siphoning Wand', ['UniqueGrantsElementalPowerSkill'], [{ gem: 'Metadata/Items/Gems/SkillGemPowerSiphon', level: 18 }])).toEqual([
      'Grants Skill: Level 18 Power Siphon',
      'Grants Skill: Pinnacle of Power',
    ]);
    // The second is of a unique's own mod.
    const screams = mods.UniqueEternalScreamsSkill1!.grantedSkills![0]!.gem;
    expect(named('Roaring Staff', ['UniqueEternalScreamsSkill1'], [{ gem: items[id('Roaring Staff')]!.grantedSkills![0]!.gem, level: 13, maxLevel: 18 }, { gem: screams, level: 13, maxLevel: 18 }])).toEqual([
      'Grants Skill: Level 13 Unleash (Max Level 18)',
      'Grants Skill: Level 13 Eternal Screams (Max Level 18)',
    ]);
    // Screamcatcher's mods are of level 1: the base's own requirement.
    expect(properties('Roaring Staff', ['UniqueEternalScreamsSkill1', 'UniqueTriggerEternalScreamsOnApplyingPin1']).requirements).toMatchObject({ level: 49, int: 87 });
  });

  it('has the one socket of jewellery socketable as other gear', () => {
    expect([items[id('Corona Amulet')]?.maxSockets, items[id('Corona Amulet')]?.socketsAs]).toEqual([1, 'Helmet']);
  });

  it('lowers the attributes it requires, rounded down', () => {
    const attributes = (...mod: [string, number]) => {
      const { str, dex } = properties('Molten Shortsword', [mod]).requirements;

      return [str, dex];
    };

    expect(attributes('ReducedLocalAttributeRequirements1', -15)).toEqual([69, 86]);
    expect(attributes('ReducedLocalAttributeRequirements3', -25)).toEqual([61, 76]);
    expect(attributes('ReducedLocalAttributeRequirements4', -30)).toEqual([57, 71]);
    expect(attributes('ReducedLocalAttributeRequirements5', -35)).toEqual([53, 66]);
  });

  it('works out the defences with the local mods and the quality', () => {
    const defences = (...input: Parameters<typeof properties>) => {
      const { armour, evasion, energyShield, ward } = properties(...input);

      return [armour, evasion, energyShield, ward].map((value) => value?.value ?? null);
    };

    // Bramble Jack, Vengeance Guardian, Armageddon Talons.
    expect(defences('Sleek Jacket', [['LocalBaseEvasionRatingAndEnergyShield8___', 187, 57]])).toEqual([null, 435, 133, null]);
    expect(defences('Woven Cap', [['LocalIncreasedEvasionRatingPercent5', 79]], 20)).toEqual([null, 636, null, null]);
    expect(defences('Runeforged Cultist Gauntlets', [['LocalIncreasedArmourAndEvasionAndLife6', 41, 46], ['LocalIncreasedArmourAndEvasion7', 94]], 20)).toEqual([251, 228, null, 42]);
    // The Bringer of Rain at two rolls, as it is and at 20% quality; the first has a rune's 18% beside its 646%.
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 646 + 18]])).toEqual([1154, 1047, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 646 + 18]], 20)).toEqual([1384, 1256, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 706]])).toEqual([1217, 1104, null, null]);
    expect(defences('Decorated Helm', [['UniqueLocalIncreasedArmourAndEvasion27', 706]], 20)).toEqual([1460, 1325, null, null]);
    // Grim Halo, as it is and at 20% quality (its rune's 18% as a mod of the same increase), and Damnation Bastion.
    const halo: [string, ...number[]][] = [['LocalIncreasedPhysicalDamageReductionRating5', 80], ['LocalIncreasedEvasionRating5', 71], ['LocalIncreasedArmourAndEvasion1', 18]];
    expect([defences('Closed Helm', halo), defences('Closed Helm', halo, 20)]).toEqual([[245, 219, null, null], [295, 263, null, null]]);
    expect(properties('Desert Buckler', [['LocalBlockChance3', 25], ['LocalIncreasedEvasionRating3', 68]])).toMatchObject({ block: { value: 25 }, evasion: { value: 260 } });
    expect(properties('Decorated Helm', []).requirements).toEqual({ level: 54, str: 42, dex: 42, int: 0 });
  });

  it("works out a weapon's damage, speed and critical hit chance, and a shield's block, rounded down", () => {
    const weapon = (...input: Parameters<typeof properties>) => {
      const { physical, elemental, critChance, attacksPerSecond } = properties(...input);

      return [physical?.min, physical?.max, ...elemental.flatMap(({ min, max }) => [min, max]), critChance?.value, attacksPerSecond?.value];
    };

    // Two of a Glass Shank.
    expect(weapon('Glass Shank', [['LocalAddedFireDamage2', 5, 7], ['LocalAddedColdDamage2', 5, 8], ['LocalIncreasedAttackSpeed2', 9]])).toEqual([4, 7, 5, 7, 5, 8, 15, 2.02]);
    expect(weapon('Glass Shank', [
      ['LocalIncreasedPhysicalDamagePercent2', 55], ['LocalAddedColdDamage2', 4, 7], ['LocalAddedLightningDamage2', 1, 17], ['LocalIncreasedAttackSpeed2', 10], ['LocalIncreasedCriticalStrikeChance2', 26],
    ], 20)).toEqual([7, 13, 4, 7, 1, 17, 18.9, 2.04]);
    // Two of a Greatbow at 40% quality; the second has a rune's 36% beside its 66%.
    expect(weapon('Greatbow', [['LocalAddedPhysicalDamage4', 9, 20], ['LocalAddedLightningDamage3', 1, 25]], 40)).toEqual([59, 123, 1, 25, 6.5, 1.1]);
    expect(weapon('Greatbow', [['LocalIncreasedPhysicalDamagePercent3', 66 + 36], ['LocalIncreasedAttackSpeed2', 10]], 40)).toEqual([93, 192, 6.5, 1.21]);

    // Pain Twine at 44%, Dread Nock at 50% (a rune's 36% beside its 127%), the most of a Greatbow.
    expect(weapon('Greatbow', [['LocalIncreasedPhysicalDamagePercent5', 120], ['LocalIncreasedAttackSpeed1', 5]], 44)).toEqual([105, 215, 6.5, 1.16]);
    expect(weapon('Greatbow', [['LocalIncreasedPhysicalDamagePercent5', 127 + 36], ['LocalAddedPhysicalDamage5', 15, 25], ['LocalIncreasedCriticalStrikeChance2', 25]], 50)).toEqual([189, 367, 8.12, 1.1]);
    // Two of a Fanatic Bow, whose 833 ms are 743 with 12% increased Attack Speed.
    expect(weapon('Fanatic Bow', [['LocalAddedColdDamage6', 48, 63], ['LocalIncreasedAttackSpeed3', 12]])).toEqual([45, 75, 48, 63, 6.5, 1.35]);
    expect(weapon('Fanatic Bow', [['LocalAddedPhysicalDamage4', 8, 18], ['LocalAddedColdDamage4', 18, 28], ['LocalIncreasedAttackSpeed3', 12]])).toEqual([53, 93, 18, 28, 6.5, 1.35]);
    expect(properties('Fanatic Bow', []).chaos).toMatchObject({ min: 28, max: 64 });
    // Eagle Blunt at 30% quality, a rune's 40% beside its 258%.
    expect(weapon('Massive Greathammer', [['LocalIncreasedPhysicalDamagePercent8', 258 + 40], ['LocalAddedPhysicalDamageTwoHand9', 44, 84]], 30)).toEqual([792, 1195, 5, 1.1]);
    // Bases that turn a part of their damage into fire.
    expect(weapon('Molten Shortsword', [['LocalAddedColdDamage5', 26, 34]])).toEqual([43, 79, 18, 34, 26, 34, 5, 1.45]);
    expect(weapon('Molten Shortsword', [['LocalAddedFireDamage5', 32, 38], ['LocalAddedColdDamage5', 25, 44]])).toEqual([43, 79, 50, 72, 25, 44, 5, 1.45]);
    expect(weapon('Blackfire Crossbow', [['LocalAddedFireDamage1', 3, 5]])).toEqual([11, 66, 9, 41, 5, 1.5]);

    const shield = (armour: number, quality: number) => {
      const got = properties('Blacksteel Tower Shield', [['LocalBlockChance1', 18], ['LocalIncreasedPhysicalDamageReductionRating6', armour]], quality);

      return [got.block?.value, got.armour?.value];
    };

    expect([shield(132, 0), shield(132, 20), shield(155, 0), shield(155, 20)]).toEqual([[30, 324], [30, 389], [30, 347], [30, 416]]);
  });

  it('raises the resistances of a ring by "increased Explicit Resistance Modifier magnitudes" and its quality added up', () => {
    // The values each rolled, and what the game shows. A tooltip sums two mods of a stat into one line: one mod a time.
    const shown = (base: string, magnitude: number, mod: string, value: number, fireQuality = 0) => {
      const explicits = [{ id: mod, values: [value] }, { id: 'AlloyEffectOfResistanceMods1', values: [magnitude] }];
      const input = {
        base: id(base), items, mods, explicits,
        ...(fireQuality > 0 && { quality: fireQuality, qualityType: qualityTypes.JewelleryQualityFire! }),
      };
      const { sections } = buildTooltip({ kind: 'item', descriptions, rarity: 'rare', ...input }, data);
      const line = sections.at(-1)!.map((spans) => spans.map((span) => span.text).join('')).find((text) => text.startsWith('+'))!;

      return [Number.parseInt(line.slice(1), 10), itemModIncreases(input).explicits[0]];
    };

    // Miracle Whorl, copied with Ctrl+Alt+C: "29% Increased", 13(12-14) and 21(21-25).
    expect([shown('Ruby Ring', 29, 'AllResistances4', 13), shown('Ruby Ring', 29, 'FireResist4', 21)]).toEqual([[16, 29], [27, 29]]);
    // Blood Eye.
    expect(shown('Amethyst Ring', 25, 'LightningResist6', 31)).toEqual([38, 25]);
    // Rune Whorl, Bramble Grip and Horror Circle: a Catalyst's quality of fire beside it. The rolls are the ones their tiers leave.
    expect([shown('Prismatic Ring', 21, 'FireResist7', 36, 20), shown('Prismatic Ring', 21, 'ColdResist8', 44, 20)]).toEqual([[50, 41], [53, 21]]);
    expect([shown('Breach Ring', 26, 'AllResistances4', 12, 40), shown('Breach Ring', 26, 'FireResist6', 33, 40), shown('Breach Ring', 26, 'ColdResist7', 37, 40)]).toEqual([[19, 66], [54, 66], [46, 26]]);
    expect([shown('Lazuli Ring', 20, 'AllResistances5', 15, 20), shown('Lazuli Ring', 20, 'FireResist6', 31, 20), shown('Lazuli Ring', 20, 'ColdResist5', 28, 20)]).toEqual([[21, 40], [43, 40], [33, 20]]);
  });

  it('raises a value held in hundredths in hundredths, and shows Honour Knuckle as the game does', () => {
    const ring = (advanced: boolean) => buildTooltip({
      kind: 'item', base: id('Gold Ring'), items, mods, descriptions, rarity: 'rare', itemLevel: 80, quality: 20, qualityType: qualityTypes.JewelleryQualityLife!, advanced,
      implicits: [{ id: items[id('Gold Ring')]!.implicits![0]!, values: [9] }],
      explicits: [
        { id: 'AddedLightningDamage9', values: [2, 70] }, { id: 'AddedColdDamage6', values: [12, 21] }, { id: 'AbyssModRingAmuletAmanamuPrefixRemnantEffect', values: [12] },
        { id: 'LifeLeech3', values: [711] }, { id: 'LifeGainedFromEnemyDeath6', values: [53] }, { id: 'ItemFoundRarityIncrease3', values: [16], crafted: true },
      ],
    }, data).sections.at(-1)!.map((line) => line.filter((span) => span.edge === undefined).map((span) => span.text).join(''));

    expect(ring(false)).toEqual([
      'Adds 12 to 21 Cold damage to Attacks',
      'Adds 2 to 70 Lightning damage to Attacks',
      'Leech 8.53% of Physical Attack Damage as Life',
      'Gain 63 Life per enemy killed',
      'Remnants you create have 12% increased effect',
      '16% increased Rarity of Items found',
    ]);
    expect(ring(true)).toEqual([
      'Adds 2(1-4) to 70(60-71) Lightning damage to Attacks',
      'Adds 12(11-13) to 21(18-21) Cold damage to Attacks',
      'Remnants you create have 12(8-15)% increased effect',
      'Leech 7.11(7-7.9)% of Physical Attack Damage as Life',
      'Gain 53(41-53) Life per enemy killed',
      '16(15-18)% increased Rarity of Items found',
    ]);
  });

  it("works out a flask's recovery and charges, and a charm's duration, to which its quality adds", () => {
    const flask = properties('Ultimate Life Flask', [['FlaskExtraLifeCostsMana5_', 96, 15], ['FlaskExtraCharges1', 25]], 20).flask;

    expect([flask?.recovery?.value, flask?.duration.value, flask?.chargesUsed.value, flask?.chargesMax.value]).toEqual([2164, 3, 10, 93]);
    // Blood of the Warrior at two rolls and qualities, Lavianga's Spirits.
    const blood = (quality: number, duration: number) => properties('Gargantuan Life Flask', ['UniqueFlaskMoreLife__1', ['UniqueFlaskDuration__1', duration]], quality).flask;
    expect([blood(23, 37), blood(21, 44)].map((one) => [one?.recovery?.value, one?.duration.value])).toEqual([[87, 6.9], [86, 7.2]]);
    expect(properties('Gargantuan Mana Flask', ['UniqueAlwaysDrinkingFlask1', ['UniqueFlaskRecoveryAmount1', -75]], 20).flask).toMatchObject({ recovery: { value: 56 }, duration: { value: 2 }, constant: true });
    // Nascent Hope by its 10% quality alone, a Stone Charm with 38% increased Duration and 20% quality.
    expect(properties('Thawing Charm', [], 10).flask?.duration.value).toBe(3.3);
    expect(properties('Stone Charm', [['CharmIncreasedDuration5', 38]], 20).flask?.duration.value).toBe(4.7);
  });
});
