/** item-core on the real data: the item and rune extractors' output of a local GGPK extract. Skipped without one. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createCdnSource } from '@poe2-toolkit/ggpk';
import { buildItems } from '@poe2-toolkit/item-extractor';
import type { ItemData } from '@poe2-toolkit/item-extractor';
import { buildBones, buildMods, checkModSources, essenceSources, genesisTreeSources, liquidEmotionSources, stonefistSources } from '@poe2-toolkit/mod-extractor';
import type { Bone, ModData } from '@poe2-toolkit/mod-extractor';
import { buildRunes } from '@poe2-toolkit/rune-extractor';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { itemInstanceInput, itemProperties } from '@poe2-toolkit/tooltip-core';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  affixLimits,
  assembleItem,
  augmentSlots,
  checkUniqueDefinitions,
  enchantLimits,
  isTransformed,
  itemAugmentSlots,
  itemStats,
  itemTags,
  jewelProblem,
  newItem,
  newUnique,
  socket,
  socketedAugments,
  socketJewel,
  socketLimit,
  socketProblem,
  statTotals,
  qualityLimit,
  uniqueModProblems,
} from '../src/index';
import type { ItemParts, UniqueDefinition } from '../src/index';

/** Safrin's Resolve, by its name in the game's data. */
const SAFRIN = "Sekhema's Resolve Fire";

/** The bases the tests put items on, by the game's id. */
const BASES = {
  AzureAmulet: 'Metadata/Items/Amulets/FourAmulet2',
  DaggerfootShoes: 'Metadata/Items/Armours/Boots/FourBootsDexInt4Endgame',
  Diamond: 'Metadata/Items/Jewels/JewelDiamond',
  DistortedAmulet: 'Metadata/Items/Amulets/FourAmuletDelirium2',
  DuskAmulet: 'Metadata/Items/Amulets/FourAmuletLake1',
  Emerald: 'Metadata/Items/Jewels/JewelDex',
  FanaticBow: 'Metadata/Items/Weapons/TwoHandWeapons/Bows/FourBow7Endgame',
  FineBelt: 'Metadata/Items/Belts/FourBelt11',
  FistsOfStone: 'Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancy',
  Garment: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexIntBase',
  GoldAmulet: 'Metadata/Items/Amulets/FourAmulet10',
  HeavyBelt: 'Metadata/Items/Belts/FourBelt9',
  IronRing: 'Metadata/Items/Rings/FourRing1',
  LesserLifeFlask: 'Metadata/Items/Flasks/FourFlaskLife1',
  MakeshiftCrossbow: 'Metadata/Items/Weapons/TwoHandWeapons/Crossbows/FourCrossbow1',
  MorningStar: 'Metadata/Items/Weapons/OneHandWeapons/OneHandMaces/FourOneHandMace9',
  OmenOfSanctification: 'Metadata/Items/Currency/OmenOnDivineSanctify',
  Ring: 'Metadata/Items/Rings/FourRingBase',
  Ruby: 'Metadata/Items/Jewels/JewelStr',
  RuneforgedFistsOfStone: 'Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancyVerisium',
  RuneforgedStockyMitts: 'Metadata/Items/Armours/Gloves/FourGlovesStr1Verisium',
  SacrificialRegalia: 'Metadata/Items/Armours/BodyArmours/FourBodyStrDexInt2',
  Sapphire: 'Metadata/Items/Jewels/JewelInt',
  SinisterQuarterstaff: 'Metadata/Items/Weapons/TwoHandWeapons/Staves/FourQuarterstaff3Endgame',
  StellarAmulet: 'Metadata/Items/Amulets/FourAmulet8',
  StockyMitts: 'Metadata/Items/Armours/Gloves/FourGlovesStr1',
  TemperedMitts: 'Metadata/Items/Armours/Gloves/FourGlovesStr3',
  TimeLostDiamond: 'Metadata/Items/Jewels/JewelRadiusDiamond',
  TimeLostRuby: 'Metadata/Items/Jewels/JewelRadiusStr',
  TribalMask: 'Metadata/Items/Armours/Helmets/FourHelmetDexInt5',
  TwigFocus: 'Metadata/Items/Armours/Focii/FourFocus1',
  TwilightLongsword: 'Metadata/Items/Weapons/TwoHandWeapons/TwoHandSwords/FourTwoHandSword12',
  UtilityBelt: 'Metadata/Items/Belts/FourBelt10',
  VaalCuirass: 'Metadata/Items/Armours/BodyArmours/FourBodyStr8',
  VileRobe: 'Metadata/Items/Armours/BodyArmours/FourBodyInt3Endgame',
  WitheredWand: 'Metadata/Items/Weapons/OneHandWeapons/Wands/FourWand1',
  WoodenBuckler: 'Metadata/Items/Armours/Shields/FourShieldDex2',
} as const;

/**
 * Uniques as an app supplies them, from Path of Building's `src/Export/Uniques/*.lua`: Atziri's Splendour (two choices,
 * six sockets), Grand Spectrum (a base per option), Tabula Rasa and Safrin's Resolve (jewel sockets), and a range
 * override and a text line of their own.
 */
const UNIQUES: UniqueDefinition[] = [
  {
    unique: "Atziri's Splendour",
    base: BASES.SacrificialRegalia,
    sockets: 6,
    explicits: [
      { id: 'UniqueOnlySocketSoulCores1' },
      { id: 'UniqueLocalNoAttributeRequirements1' },
      { id: 'UniqueAtziriSplendourArmour1', when: { defence: ['armour'] } },
      { id: 'UniqueAtziriSplendourEnergyShield1', when: { defence: ['energyShield'] } },
      { id: 'UniqueAllResistances27', rolls: [[15, 20]] },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromHelmet1', when: { slot: ['helmet'] } },
      { id: 'UniqueLocalSoulCoreAlsoGainBenefitsFromGloves1', when: { slot: ['gloves'] } },
      { text: 'Has a line no mod of the data has' },
    ],
    choices: [
      { id: 'slot', label: 'Soul cores count as', options: [{ id: 'helmet', label: 'Helmet' }, { id: 'gloves', label: 'Gloves' }] },
      { id: 'defence', label: 'Defence', options: [{ id: 'armour', label: 'Armour' }, { id: 'energyShield', label: 'Energy Shield' }] },
    ],
  },
  {
    unique: 'Grand Spectrum',
    base: BASES.Ruby,
    explicits: [
      { id: 'UniqueMaximumLifePerStackableJewel1', when: { jewel: ['ruby'] } },
      { id: 'UniqueMaximumSpiritPerStackableJewel1', when: { jewel: ['emerald'] } },
      { id: 'UniqueAllResistancePerStackableJewel1', when: { jewel: ['sapphire'] } },
    ],
    choices: [
      {
        id: 'jewel',
        label: 'Jewel',
        options: [
          { id: 'ruby', label: 'Ruby', base: BASES.Ruby, variant: 0 },
          { id: 'emerald', label: 'Emerald', base: BASES.Emerald, variant: 1 },
          { id: 'sapphire', label: 'Sapphire', base: BASES.Sapphire, variant: 2 },
        ],
      },
    ],
  },
  { unique: 'Tabula Rasa', base: BASES.Garment, jewelSockets: 6, explicits: [{ id: 'RemoveStatsFromTabulaRasa' }] },
  {
    unique: SAFRIN,
    base: BASES.Ring,
    jewelSockets: 1,
    explicits: [{ id: 'UniqueOnlySocketRubyJewel1' }, { id: 'UniqueItemFoundRarityIncrease15' }, { id: 'UniqueAllAttributes9' }, { id: 'UniqueColdAndLightningResPerFireResItem1' }],
  },
];

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const TABLES_DIR = join(EXTRACT, 'tables/English');

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'SoulCoreStatCategories.json')) && existsSync(join(EXTRACT, 'config.json'));
}

/** The augments the tests put in, by the game's id. */
const RUNES = {
  IronRune: 'Metadata/Items/SoulCores/RuneEnhance',
  SoulCoreOfAzcapa: 'Metadata/Items/SoulCores/SoulCoreLight',
  MedvedsTending: 'Metadata/Items/SoulCores/RuneWarpingSoulInfluence',
  WardingRuneOfProtection: 'Metadata/Items/SoulCores/RuneWardSpecial2',
  CadigansEpiphany: 'Metadata/Items/SoulCores/RuneWarpingCreateJewelSocket',
  SoulCoreOfTacati: 'Metadata/Items/SoulCores/SoulCoreChaos',
  SoulCoreOfZalatl: 'Metadata/Items/SoulCores/SoulCoreMaxMana',
  AncientRuneOfRetaliation: 'Metadata/Items/SoulCores/RuneOfTheAncients13',
  SerlesTriumph: 'Metadata/Items/SoulCores/RuneWarpingAdditionalSuffix',
  KolrsHunt: 'Metadata/Items/SoulCores/RuneWarpingMarksmanInfluence',
  EmergentPossibility: 'Metadata/Items/SoulCores/EmergentPossibility',
  IdolOfKraityn: 'Metadata/Items/SoulCores/IdolSpecial6',
  AstridsCreativity: 'Metadata/Items/SoulCores/RuneWarpingAdditionalCraftedMod',
  AmanamusGaze: 'Metadata/Items/SoulCores/AmanamusGaze',
  LegacyOfKingsguard: 'Metadata/Items/SoulCores/RuneOlrothsLegacyKingsguard',
  TecrodsGaze: 'Metadata/Items/SoulCores/TecrodsGaze',
  LegacyOfBlackbraid: 'Metadata/Items/SoulCores/RuneOlrothsLegacyBlackbraid',
} as const;

describe.skipIf(!available())('item-core on the real data', () => {
  let data: { items: ItemData; augments: RuneData; mods: ModData; uniques: UniqueDefinition[]; bones: Bone[] };

  beforeAll(async () => {
    const { patch } = JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')) as { patch: string };
    const source = await createCdnSource({ patch, tablesDir: TABLES_DIR, cacheDir: join(EXTRACT, '.cache') });

    data = { items: await buildItems(source), augments: await buildRunes(source), mods: await buildMods(source), uniques: UNIQUES, bones: await buildBones(source) };
  });

  it("puts a rune's slots on the items the game puts them on", () => {
    const slots = (base: string) => augmentSlots(data.items[base]!, data.augments[RUNES.IronRune]!);

    expect([BASES.VaalCuirass, BASES.MakeshiftCrossbow, BASES.WitheredWand, BASES.WoodenBuckler, BASES.TwigFocus, BASES.IronRing].map(slots)).toEqual([
      ['Armour'],
      ['Martial Weapon'],
      ['Wand or Staff'],
      ['Armour'],
      ['Armour'],
      [],
    ]);
  });

  it('gives what an item does stat by stat, as the README has it', () => {
    const armour = { ...socket(data, newItem(data, BASES.VaalCuirass, 'rare'), 0, RUNES.IronRune), explicits: [{ id: 'Strength1', values: [7] }] };
    const stats = itemStats(data, armour);

    expect(stats[0]).toEqual({ stat: 'additional_strength', value: 7, source: { kind: 'explicit', id: 'Strength1', index: 0 } });
    expect(stats.slice(1).every(({ source }) => source.kind === 'augment' && source.id === RUNES.IronRune && source.socket === 0)).toBe(true);
    expect(statTotals(stats)['additional_strength']).toBe(7);
  });

  it('raises six Soul Cores of Azcapa on gloves by 16% to the 66 the game shows, not 69', () => {
    const gloves = {
      ...newItem(data, BASES.StockyMitts, 'rare'),
      sockets: Array.from({ length: 6 }, () => RUNES.SoulCoreOfAzcapa),
      explicits: [{ id: 'UniqueMutatedVaalLocalSoulCoreEffect', values: [16] }],
    };

    expect(statTotals(itemStats(data, gloves))).toEqual({ 'local_soul_core_effect_+%': 16, 'gold_+%_from_enemies': 66 });
  });

  it('reads every mod of the data', () => {
    const ring = newItem(data, BASES.IronRing, 'rare');
    const failed = Object.entries(data.mods).filter(([id, { rolls, radiusPassives }]) => {
      const given = itemStats(data, { ...ring, explicits: [{ id, values: rolls.map(({ max }) => max) }] }).filter(({ source }) => source.kind === 'explicit');

      return given.length !== rolls.filter(({ passive }) => passive !== true).length || given.some((each) => each.radiusPassives !== radiusPassives);
    });

    expect(failed.map(([id]) => id)).toEqual([]);
  });

  it("puts a body armour's Soul mods on it with Medved's Tending in a socket, and a desecrated mod its tags let on", () => {
    const at = (id: string) => ({ id, values: data.mods[id]!.rolls.map(({ min }) => min) });
    const parts = {
      base: BASES.VaalCuirass,
      rarity: 'rare' as const,
      itemLevel: 80,
      explicits: [at('SoulInfluenceIncreasedLifePercent'), at('AbyssModBodyShieldUlamanSuffixHitsAgainstYouReducedCriticalDamage')],
    };

    expect(() => assembleItem(data, parts)).toThrow(/not-on-base|SoulInfluence/);
    const item = assembleItem(data, { ...parts, sockets: [RUNES.MedvedsTending, null] });

    expect(item.explicits?.map(({ id }) => id)).toEqual(parts.explicits.map(({ id }) => id));
    expect(itemTags(data, item)).toContain('soul');
  });

  it('puts together a mace of item level 47 seen on trade, its abyss mod of level 65 among its affixes', () => {
    const parts = {
      base: BASES.MorningStar,
      rarity: 'rare' as const,
      itemLevel: 47,
      implicits: [{ id: 'MaceImplicitSunderArmourChance1', values: [19] }],
      explicits: [
        { id: 'ReducedLocalAttributeRequirements3', values: [-25] },
        { id: 'WeaponElementalDamage2', values: [45] },
        { id: 'LifeGainPerTargetLocal2', values: [3] },
        { id: 'StunDamageIncrease1', values: [22] },
        { id: 'AbyssMod1HMaceAmanamuPrefixDamageAgainstFullyArmourBrokenEnemies', values: [44] },
      ],
    };

    expect(assembleItem(data, parts).explicits).toEqual(parts.explicits);
  });

  it("puts an essence's mod of level 72 on an amulet of item level 32, as a player's has it", () => {
    const parts = { base: BASES.AzureAmulet, rarity: 'rare' as const, itemLevel: 32, explicits: [{ id: 'EssenceGlobalDefences1', values: [25] }] };

    expect(data.mods.EssenceGlobalDefences1?.spawnLevel).toBe(72);
    expect(assembleItem({ ...data, modSources: essenceSources(data.mods) }, parts).explicits).toEqual(parts.explicits);
  });

  it("holds as many notables on Strugglescream as the data has mods for them, and as many corruptions on Glimpse of Chaos as it has of its own", () => {
    const item = (base: string, id: string) => ({ base, rarity: 'unique' as const, corrupted: true, sockets: [], explicits: [{ id, values: [data.mods[id]!.rolls[0]!.max] }] });

    expect(enchantLimits(data, item(BASES.StellarAmulet, 'UniqueMultipleAnointments1'))).toEqual({ instilled: Object.keys(data.mods).filter((id) => /^GrantedPassive\d?$/.test(id)).length, corruptions: 2 });
    expect(enchantLimits(data, item(BASES.TribalMask, 'UniqueModifyableWhileCorrupted1')).corruptions).toBe(Object.keys(data.mods).filter((id) => id.startsWith('SpecialCorruption')).length);
  });

  it('puts together a rare amulet seen on trade: two notables and a corruption', () => {
    const corruption = 'CorruptionManaFlaskChargeGeneration1';
    const enchants = [{ id: 'GrantedPassive', values: [49088] }, { id: 'GrantedPassive2', values: [44330] }, { id: corruption, values: data.mods[corruption]!.rolls.map(({ min }) => min) }];

    expect(assembleItem(data, { base: BASES.DistortedAmulet, rarity: 'rare', corrupted: true, enchants }).enchants).toEqual(enchants);
  });

  it("puts a Liquid Emotion's mods on each jewel it names and no other", () => {
    const sources = liquidEmotionSources(data.mods);
    const basic: string[] = [BASES.Ruby, BASES.Emerald, BASES.Sapphire, BASES.Diamond];
    // Each with its Time-Lost one.
    const jewels = basic.flatMap((id) => [id, id.replace('Jewels/Jewel', 'Jewels/JewelRadius')]);
    const on = (mod: string) =>
      jewels.filter((base) => {
        try {
          assembleItem({ ...data, modSources: sources }, { base, rarity: 'rare', explicits: [{ id: mod, values: data.mods[mod]!.rolls.map(({ max }) => max) }] });

          return true;
        } catch {
          return false;
        }
      });

    expect(checkModSources(data.mods, sources)).toEqual([]);
    expect(on('CraftedJewelPrefixEffect')).toEqual(basic);
    expect(on('CraftedJewelRadiusFireResistance')).toEqual([BASES.TimeLostRuby]);
    expect(on('CraftedJewelAdditionalPrefixAllowed')).toEqual(jewels);
  });

  it("puts a jewel's upgraded corruption on a jewel, not on boots", () => {
    const parts = { rarity: 'rare' as const, corrupted: true, enchants: [{ id: 'CorruptionUpgradeJewelColdResist1', values: [20] }] };

    expect(assembleItem(data, { ...parts, base: BASES.Ruby }).enchants).toEqual(parts.enchants);
    expect(() => assembleItem(data, { ...parts, base: BASES.DaggerfootShoes })).toThrow('enchant 0 CorruptionUpgradeJewelColdResist1 not-on-base');
  });

  it("puts the Genesis Tree's affixes on the ring, the amulet or the belt each names", () => {
    const sources = genesisTreeSources(data.mods);
    const bases: Record<string, string> = { Ring: BASES.IronRing, Amulet: BASES.GoldAmulet, Belt: BASES.UtilityBelt };

    expect(sources).toHaveLength(36);
    expect(checkModSources(data.mods, sources)).toEqual([]);

    for (const { mod, itemClasses } of sources) {
      const parts = { base: bases[itemClasses[0]!]!, rarity: 'rare' as const, explicits: [{ id: mod, values: data.mods[mod]!.rolls.map(({ max }) => max) }] };

      expect(() => assembleItem(data, parts)).toThrow('not-on-base');
      expect(assembleItem({ ...data, modSources: sources }, parts).explicits).toEqual(parts.explicits);
    }
  });

  it("puts a Genesis tree's desecrated mod on a ring by the Altered Collarbone, not without the bones", () => {
    const parts = { base: BASES.IronRing, rarity: 'rare' as const, itemLevel: 80, explicits: [{ id: 'GenesisTreeRingMinionPuppetMaster', values: data.mods.GenesisTreeRingMinionPuppetMaster!.rolls.map(({ min }) => min) }] };
    const boneless = { items: data.items, augments: data.augments, mods: data.mods };

    expect(assembleItem(data, parts).explicits).toHaveLength(1);
    expect(() => assembleItem(boneless, parts)).toThrow('GenesisTreeRingMinionPuppetMaster not-on-base');
  });

  it("takes a Dusk Amulet's affixes as its implicit allows, and a ring's or an amulet's quality to the infuser's 30", () => {
    const item = (base: string) => ({ base, rarity: 'rare' as const, sockets: [] });

    expect(affixLimits(data, item(BASES.DuskAmulet), 'rare')).toEqual({ prefixes: 4, suffixes: 2 });
    expect(affixLimits(data, item(BASES.GoldAmulet), 'rare')).toEqual({ prefixes: 3, suffixes: 3 });
    expect(affixLimits(data, item(BASES.Ruby), 'rare')).toEqual({ prefixes: 2, suffixes: 2 });
    expect(affixLimits(data, { ...item(BASES.TimeLostRuby), explicits: [{ id: 'CraftedJewelAdditionalPrefixAllowed', values: [1, 0] }] }, 'rare')).toEqual({ prefixes: 3, suffixes: 2 });
    expect([BASES.GoldAmulet, BASES.IronRing, BASES.Ruby, BASES.HeavyBelt, BASES.LesserLifeFlask].map((base) => qualityLimit(data, item(base)))).toEqual([30, 30, 20, 0, 20]);
  });

  it('makes a Bejewelled sword with one augment socket and one jewel socket, and gains it none', () => {
    expect(newItem(data, BASES.TwilightLongsword, 'rare')).toEqual({ base: BASES.TwilightLongsword, rarity: 'rare', sockets: [null], jewels: [null] });
    const sword = assembleItem(data, { base: BASES.TwilightLongsword, rarity: 'rare', sockets: [RUNES.IronRune], jewels: [{ base: BASES.Ruby, rarity: 'rare' }] });

    expect([sword.sockets, sword.jewels?.map((jewel) => jewel?.base)]).toEqual([[RUNES.IronRune], [BASES.Ruby]]);
    expect(() => assembleItem(data, { base: BASES.TwilightLongsword, rarity: 'rare', exceptional: true })).toThrow(/exceptional not-on-base/);
    expect(() => assembleItem(data, { base: BASES.TwilightLongsword, rarity: 'rare', corrupted: true, sockets: [RUNES.IronRune, RUNES.IronRune] })).toThrow(`socket 1 ${RUNES.IronRune} limit`);
  });

  it('sockets a body armour as many times as it rolls, and keeps a second of a limited rune out', () => {
    let item = newItem(data, BASES.VaalCuirass, 'rare');

    expect(item.sockets).toEqual([null, null]);
    item = socket(data, item, 0, RUNES.WardingRuneOfProtection);
    expect(socketProblem(data, item, 1, RUNES.WardingRuneOfProtection)).toBe('limit');
    item = socket(data, item, 1, RUNES.IronRune);
    expect(socketedAugments(data, item).augmentSlots).toEqual(['Armour']);
  });

  it("keeps one Ancient Augment and one of Aldur's Legacy to an item, and a unique free of the runes that go in none", () => {
    const gazed = socket(data, newItem(data, BASES.VaalCuirass, 'rare'), 0, RUNES.AmanamusGaze);
    const legacy = socket(data, newItem(data, BASES.VaalCuirass, 'rare'), 0, RUNES.LegacyOfKingsguard);
    const unique = { ...newItem(data, BASES.VaalCuirass, 'unique'), unique: "Kaom's Heart" };

    expect(socketProblem(data, gazed, 1, RUNES.TecrodsGaze)).toBe('limit');
    expect(socketProblem(data, legacy, 1, RUNES.LegacyOfBlackbraid)).toBe('limit');
    expect(socketProblem(data, unique, 0, RUNES.MedvedsTending)).toBe('unique');
  });

  it("gives Tabula Rasa six jewel sockets and Safrin's Resolve one for a Ruby, Cadigan's Epiphany gloves one", () => {
    const jewel = (base: string) => ({ base, rarity: 'rare' as const, sockets: [] });
    const tabula = newUnique(data, 'Tabula Rasa');

    expect(checkUniqueDefinitions(data)).toEqual([]);
    const safrin = newUnique(data, SAFRIN);
    const gloves = socket(data, newItem(data, BASES.StockyMitts, 'rare'), 0, RUNES.CadigansEpiphany);

    expect(tabula.jewels).toHaveLength(6);
    expect(tabula.sockets).toEqual([]);
    expect(socketJewel(data, tabula, 2, jewel(BASES.TimeLostDiamond)).jewels![2]).toEqual(jewel(BASES.TimeLostDiamond));
    expect(jewelProblem(data, safrin, 0, jewel(BASES.Emerald))).toBe('only');
    expect(jewelProblem(data, safrin, 0, jewel(BASES.Ruby))).toBeNull();
    expect(gloves).toMatchObject({ sockets: [], socketsDestroyedBy: RUNES.CadigansEpiphany, jewels: [null] });
    expect(socketLimit(data, gloves)).toBe(0);
  });

  it("makes Atziri's Splendour at its two choices, with its six sockets, its range override and none of its text", () => {
    const armour = newUnique(data, "Atziri's Splendour");
    const shield = newUnique(data, "Atziri's Splendour", { slot: 'gloves', defence: 'energyShield' });

    expect(armour).toMatchObject({ base: BASES.SacrificialRegalia, picks: { slot: 'helmet', defence: 'armour' }, sockets: [null, null, null, null, null, null] });
    expect(armour.explicits!.map(({ id }) => id)).toEqual([
      'UniqueOnlySocketSoulCores1',
      'UniqueLocalNoAttributeRequirements1',
      'UniqueAtziriSplendourArmour1',
      'UniqueAllResistances27',
      'UniqueLocalSoulCoreAlsoGainBenefitsFromHelmet1',
    ]);
    expect(armour.explicits!.find(({ id }) => id === 'UniqueAllResistances27')?.values).toEqual([20]);
    expect(shield.explicits!.map(({ id }) => id)).toContain('UniqueAtziriSplendourEnergyShield1');
    expect(uniqueModProblems(data, armour)).toEqual([]);
    // "Only Soul Cores can be Socketed in this item".
    expect(socketProblem(data, armour, 0, RUNES.IronRune)).toBe('only');
    expect(socketProblem(data, armour, 0, RUNES.SoulCoreOfTacati)).toBeNull();
    // 12% all resistances: below the override's 15, within the mod's own 10 to 20.
    expect(uniqueModProblems(data, { ...armour, explicits: armour.explicits!.map((mod) => (mod.id === 'UniqueAllResistances27' ? { ...mod, values: [12] } : mod)) })).toEqual([
      { mod: 'UniqueAllResistances27', problem: 'out-of-range', roll: 0 },
    ]);
  });

  it("gives tooltip-core a unique from its definition: its mods' values, its properties computed from them as a rare's", () => {
    const armour = newUnique(data, "Atziri's Splendour");
    const input = itemInstanceInput(data, armour)!;
    const base = data.items[BASES.SacrificialRegalia]!.armour!;

    expect(input).toMatchObject({ base: BASES.SacrificialRegalia, unique: "Atziri's Splendour", rarity: 'unique' });
    expect(input.explicits).toContainEqual({ id: 'UniqueAllResistances27', values: [20], ranges: [[15, 20]] });
    expect(input.explicits).toContainEqual({ text: 'Has a line no mod of the data has', type: 'Unique' });
    // "300% increased Armour" on the base's armour, as on a rare.
    expect(itemProperties(input).armour).toEqual({ value: base.armour * 4, modified: true });
  });

  it('puts Grand Spectrum on the jewel its option picks', () => {
    expect(newUnique(data, 'Grand Spectrum', { jewel: 'emerald' })).toMatchObject({
      base: BASES.Emerald,
      explicits: [{ id: 'UniqueMaximumSpiritPerStackableJewel1', values: [2, 1] }],
    });
  });

  it("puts Atziri's Splendour and a Tabula Rasa together from their parts, and throws for what the game does not let in", () => {
    const parts = { unique: "Atziri's Splendour", picks: { defence: 'energyShield' }, sockets: [RUNES.SoulCoreOfTacati, null], quality: 20 };

    expect(assembleItem(data, parts)).toMatchObject({ base: BASES.SacrificialRegalia, quality: 20, sockets: [RUNES.SoulCoreOfTacati, null] });
    expect(() => assembleItem(data, { ...parts, sockets: [RUNES.SoulCoreOfTacati, RUNES.IronRune] })).toThrow(`socket 1 ${RUNES.IronRune} only`);

    const jewels = [{ base: BASES.Ruby, rarity: 'magic' as const }];

    expect(assembleItem(data, { unique: 'Tabula Rasa', jewels }).jewels).toEqual([{ base: BASES.Ruby, rarity: 'magic', sockets: [] }, null, null, null, null, null]);
    expect(() => assembleItem(data, { unique: 'Tabula Rasa', jewels: [...jewels, { unique: 'Grand Spectrum', picks: { jewel: 'sapphire' } }] })).toThrow('jewel 1 unique');
  });

  it('knows every gear a stat of the data says an item takes augments as, a shield by the classes the runes give it', () => {
    const ids = Object.keys(data.mods).filter((id) => data.mods[id]!.rolls.some(({ stat }) => /^local_item_benefit_socketable_as_if_|_gain_benefits_from_\w+_as_well$/.test(stat)));
    const core = data.augments[RUNES.SoulCoreOfZalatl]!;
    const belt = { base: BASES.FineBelt, rarity: 'unique' as const, sockets: [], explicits: [{ id: 'LocalItemBenefitSocketableAsIfShieldUnique__1', values: [1] }] };

    expect(ids.length).toBeGreaterThan(10);
    ids.forEach((id) => expect(() => itemAugmentSlots(data, { base: BASES.VaalCuirass, rarity: 'unique', sockets: [], explicits: [{ id, values: [1] }] }, core)).not.toThrow());
    expect(data.augments[RUNES.AncientRuneOfRetaliation]!.slotClasses.Shields).toEqual(['TowerShield', 'Targe', 'CrestShield', 'Buckler']);
    expect(itemAugmentSlots(data, belt, data.augments[RUNES.AncientRuneOfRetaliation]!)).toEqual(['Shields']);
    expect(assembleItem(data, { unique: "Atziri's Splendour", sockets: [RUNES.SoulCoreOfZalatl] }).sockets).toEqual([RUNES.SoulCoreOfZalatl]);
  });

  it("counts Serle's Triumph toward a bow's suffixes, and keeps Medved's Tending in a corrupted body armour", () => {
    const bow = { base: BASES.FanaticBow, rarity: 'rare' as const, sockets: [RUNES.SerlesTriumph] };

    expect(affixLimits(data, bow, 'rare')).toEqual({ prefixes: 3, suffixes: 4 });
    expect(assembleItem(data, { base: BASES.VileRobe, rarity: 'rare', corrupted: true, sockets: [RUNES.MedvedsTending, null], explicits: [{ id: 'SoulInfluenceIncreasedManaPercent', values: data.mods.SoulInfluenceIncreasedManaPercent!.rolls.map(({ max }) => max) }] }).explicits).toHaveLength(1);
  });

  it("takes a Martial Artist's gloves, turned into Fists of Stone, as players' builds have them", () => {
    const wrap = (id: string, ...values: number[]) => ({ id: `HandWraps${id}`, values: values.length > 0 ? values : data.mods[`HandWraps${id}`]!.rolls.map(({ max }) => max) });
    const sources = { ...data, modSources: stonefistSources(data.mods) };
    // Loath Claw: its fourth suffix by Serle's Triumph.
    const claw: ItemParts = {
      base: BASES.FistsOfStone, rarity: 'rare', itemLevel: 80, quality: 20, exceptional: true, sockets: [RUNES.SerlesTriumph, RUNES.KolrsHunt],
      explicits: ['AddedLightningDamage8', 'AddedPhysicalDamage9', 'LocalIncreasedEvasionRatingPercent6', 'IncreasedAttackSpeed4', 'Dexterity8', 'LightningResist7', 'ColdResist7'].map((id) => wrap(id)),
    };
    const uniques = [{
      unique: 'Lochtonial Caress', base: BASES.TemperedMitts,
      explicits: ['UniqueIncreasedSkillSpeed1', 'UniqueLocalIncreasedPhysicalDamageReductionRating3', 'UniqueIncreasedLife9', 'UniqueMaximumManaIncrease3', 'UniqueShareChargesWithAllies1'].map((id) => ({ id })),
    }];
    const caress: ItemParts = {
      unique: 'Lochtonial Caress', base: BASES.FistsOfStone, itemLevel: 80, quality: 9, sockets: [RUNES.EmergentPossibility, RUNES.IdolOfKraityn],
      explicits: [wrap('UniqueIncreasedSkillSpeed1', 17), wrap('UniqueShareChargesWithAllies1', 10, 9, 6)],
      enchants: [{ id: 'CorruptionMaximumFrenzyCharges1', values: [1] }],
    };

    expect(assembleItem(sources, claw).explicits).toEqual(claw.explicits);
    expect(() => assembleItem(sources, { ...claw, base: BASES.RuneforgedStockyMitts })).toThrow('not-on-base');
    expect(assembleItem({ ...data, uniques }, { ...caress, corrupted: true }).explicits).toHaveLength(5);
    // The export of the build does not say it is corrupted, which its enchantment needs.
    expect(() => assembleItem({ ...data, uniques }, caress)).toThrow('enchant 0 CorruptionMaximumFrenzyCharges1 not-corrupted');
    expect(Object.keys(data.items).filter((name) => isTransformed(data, data.items[name]!))).toEqual([BASES.FistsOfStone, BASES.RuneforgedFistsOfStone]);
  });

  it("lets Astrid's Creativity alone allow a second crafted mod, as players' items have", () => {
    const more = 'local_can_have_additional_crafted_mods';
    const augments = Object.keys(data.augments).filter((id) => data.augments[id]!.effectStats?.some(({ stats }) => stats.some(({ stat }) => stat === more)));
    // Brood Cry of a player's build (1.0.1.2.2): two essences' mods.
    const explicits = ['EssenceAttackSkillLevel2H1', 'EssenceOnslaughtonKill1'].map((id) => ({ id, values: data.mods[id]!.rolls.map(({ max }) => max), crafted: true }));
    const essences = { ...data, modSources: essenceSources(data.mods) };
    const brood = { base: BASES.SinisterQuarterstaff, rarity: 'rare' as const, explicits };

    expect(augments).toEqual([RUNES.AstridsCreativity]);
    expect(Object.keys(data.mods).filter((id) => data.mods[id]!.rolls.some(({ stat }) => stat === more))).toEqual([]);
    expect(assembleItem(essences, { ...brood, sockets: [RUNES.AstridsCreativity, null] }).explicits).toEqual(explicits);
    expect(() => assembleItem(essences, brood)).toThrow('explicit 1 EssenceOnslaughtonKill1 limit');
  });

  it('takes a corrupted item where its base can be, a sanctified one where it is rare, as the omen says', () => {
    const texts = JSON.parse(readFileSync(join(TABLES_DIR, 'KeywordPopups.json'), 'utf8')) as { Id?: string; Definition?: string }[];

    expect(() => assembleItem(data, { base: BASES.OmenOfSanctification, corrupted: true })).toThrow('corrupted not-on-base');
    expect(assembleItem(data, { base: BASES.VaalCuirass, corrupted: true, rarity: 'rare', sanctified: true })).toMatchObject({ corrupted: true, sanctified: true });
    const twice = { corrupted: true, twiceCorrupted: true };

    for (const parts of [{ base: BASES.VaalCuirass }, { base: BASES.Ruby }, { unique: 'Tabula Rasa' }]) {
      expect(assembleItem(data, { ...parts, ...twice })).toMatchObject(twice);
    }

    expect(() => assembleItem(data, { base: BASES.LesserLifeFlask, ...twice })).toThrow('twiceCorrupted not-on-base');
    expect(() => assembleItem(data, { unique: 'Tabula Rasa', sanctified: true })).toThrow('sanctified not-rare');
    // What `exceptional` leaves to the quality limit.
    expect(texts.find(({ Id }) => Id === 'ExceptionalItem')?.Definition).toContain('[Quality] over maximum or an additional [Augment] Socket');
  });

  it("takes a corrupted unique's values past their rolls, as the game gives them on a player's Meginord's Girdle (1.0.1.2.3)", () => {
    const belt = 'Metadata/Items/Belts/FourBelt1';
    const explicits = ['UniqueColdResist12', 'UniqueReducedFlaskChargesUsed2', 'UniqueIncreasedFlaskChargesGained1', 'UniqueGenerateRageOnLifeFlaskEndedIfEnoughStrength1'];
    const uniques: UniqueDefinition[] = [{ unique: "Meginord's Girdle", base: belt, explicits: explicits.map((id) => ({ id })) }];
    // "+41% to Cold Resistance", "52% increased Flask Charges used", "83% increased Flask Charges gained", "Gain 35 Rage ...".
    const rolled = [41, 52, 83, 35].map((value, i) => ({ id: explicits[i]!, values: [value] }));
    const parts = { unique: "Meginord's Girdle", itemLevel: 80, explicits: rolled };

    expect(assembleItem({ ...data, uniques }, { ...parts, corrupted: true })).toMatchObject({ corrupted: true, explicits: rolled });
    expect(() => assembleItem({ ...data, uniques }, parts)).toThrow(/UniqueReducedFlaskChargesUsed2.*range/);
    expect(uniqueModProblems({ ...data, uniques }, assembleItem({ ...data, uniques }, { ...parts, corrupted: true }))).toEqual([]);
  });

  it("holds a corrupted Mageblood to the fourteen legacies there are, and a Flesh Crucible to its keystones", () => {
    const belt = 'Metadata/Items/Belts/FourBelt1';
    const problem = (id: string, value: number): string | null => {
      try {
        assembleItem({ ...data, uniques: [{ unique: 'Mageblood', base: belt, explicits: [{ id }] }] }, { unique: 'Mageblood', corrupted: true, explicits: [{ id, values: [value] }] });
      } catch (error) {
        return (error as Error).message;
      }

      return null;
    };

    expect([1, 14].map((value) => problem('UniqueMagesLegacy01', value))).toEqual([null, null]);
    expect([0, 15, 18].map((value) => problem('UniqueMagesLegacy01', value))).toEqual(Array(3).fill(expect.stringContaining('range')));
    expect(problem('UniqueRandomKeystoneFromTable1', 38)).toBeNull();
    expect(problem('UniqueRandomKeystoneFromTable1', 39)).toContain('range');
  });

  it("takes a sanctified item's values as the game's keyword says: 78% to 122% of each mod's roll", () => {
    const keywords = JSON.parse(readFileSync(join(TABLES_DIR, 'KeywordPopups.json'), 'utf8')) as { Id?: string; Definition?: string }[];

    // The rule item-core keeps: a new patch that changes it fails here.
    expect(keywords.find(({ Id }) => Id === 'Sanctified')?.Definition).toContain('by a random value ranging from 78% to 122% for each modifier');
  });
});
