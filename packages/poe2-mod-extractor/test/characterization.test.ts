/** Characterization test: rebuild mod data from a real GGPK extract and assert it reproduces the deployed golden `mods.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { buildStatIndex, createCdnSource, inUnit, MOD_DOMAINS, schemaEnum, unknownHandlers } from '@poe2-toolkit/ggpk';
import type { TableSchema } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildBones } from '../src/buildBones';
import { buildMods, MOD_GENERATION_TYPES } from '../src/buildMods';
import type { ModData } from '../src/buildMods';
import { addableMods, AFFIX_LIMITS, checkModSources, gameTier, MOD_COUNTS, modLadders, stonefistSources } from '../src/rolls';
import type { AffixRarity, Bone } from '../src/rolls';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_MODS = join(GOLDEN, 'mods.json');

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/**
 * A mod without the fields newer than the golden data, compared on their own: the lines with keyword links kept, the
 * tags by name and by id, the shown ends of each roll and whether it scales, whether it is desecrated or Bloodforged, the item classes of its essences, the jewels of its emotions, the skills it grants,
 * its domain's number, the item level it goes on from.
 */
function withoutNewer(mod: ModData[string]): object {
  const older: Partial<Omit<ModData[string], 'rolls'>> & { rolls?: object[] } = { ...mod };

  delete older.hash;
  delete older.statsMarkup;
  delete older.tags;
  delete older.tagIds;
  delete older.desecrated;
  delete older.bloodforged;
  delete older.essenceItemClasses;
  delete older.liquidEmotionBases;
  delete older.grantedSkills;
  delete older.domainId;
  delete older.spawnLevel;
  delete older.radiusPassives;
  delete older.transformedFrom;
  older.rolls = mod.rolls.map(({ stat, min, max }) => ({ stat, min, max }));

  return older;
}

/** A line with its keyword links reduced to the text they show, as `stats` has it. */
function shown(line: string): string {
  return line.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_, key: string, text?: string) => text ?? key);
}

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'Mods.json')) && existsSync(GOLDEN_MODS);
}

describe.skipIf(!available())('mods 1:1 against the deployed golden', () => {
  let built: ModData;
  let golden: ModData;
  let bones: Bone[];
  let descriptions: Uint8Array | null;

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildMods(source);
    bones = await buildBones(source);
    descriptions = await source.file('data/statdescriptions/stat_descriptions.csd');
    golden = JSON.parse(readFileSync(GOLDEN_MODS, 'utf8')) as ModData;
  });

  it("gives each mod the game's number of its id", () => {
    const numbers = new Map((JSON.parse(readFileSync(join(TABLES_DIR, 'Mods.json'), 'utf8')) as { Id: string; HASH32: number }[]).map((row) => [row.Id, row.HASH32]));

    expect(Object.keys(built).filter((id) => built[id]!.hash !== numbers.get(id))).toEqual([]);
  });

  it('reproduces every mod exactly', () => {
    // Compared mod by mod, naming the ones that differ: a diff of the whole map would not fit in memory.
    expect(Object.keys(built)).toEqual(Object.keys(golden));
    expect(Object.keys(built).filter((id) => !isDeepStrictEqual(withoutNewer(built[id]!), withoutNewer(golden[id]!)))).toEqual([]);
  });

  it("pairs the modifiers of Fists of Stone with the ordinary ones, an affix's by its name too", () => {
    const transformed = Object.entries(built).filter(([, mod]) => mod.transformedFrom !== undefined);
    const paired = transformed.flatMap(([id, mod]) => (mod.transformedFrom == null ? [] : [{ id, mod, ordinary: built[mod.transformedFrom]! }]));

    expect(transformed.every(([id]) => id.startsWith('HandWraps'))).toBe(true);
    // 628 and 617 on 1.0.1.2.2.
    expect(transformed.length).toBeGreaterThan(600);
    expect(transformed.length - paired.length).toBe(11);
    expect(paired.filter(({ mod, ordinary }) => mod.name !== ordinary.name).map(({ id }) => id)).toEqual([]);
    expect(stonefistSources(built).length).toBeGreaterThan(350);
    expect(checkModSources(built, stonefistSources(built))).toEqual([]);
  });

  it('gives every roll its unit: the ends its line shows come out of the raw ones by it', () => {
    const rolls = Object.entries(built).flatMap(([id, mod]) => mod.rolls.map((roll) => ({ id, roll })));
    const shownEnds = rolls.filter(({ roll }) => roll.displayMin !== null && roll.displayMax !== null && roll.unit !== null);
    const wrong = shownEnds.filter(({ roll: { min, max, unit, displayMin, displayMax } }) => {
      const ends = [min, max].map((end) => (unit ? inUnit(unit, end) : end)).sort((a, b) => a - b);

      return ends[0] !== displayMin || ends[1] !== displayMax;
    });

    expect(shownEnds.length).toBeGreaterThan(14_000);
    expect(wrong.map(({ id }) => id)).toEqual([]);
    // Their lines write the value by a rule that is no division: no affix an item rolls.
    expect(rolls.filter(({ id, roll }) => roll.unit === null && ['Prefix', 'Suffix'].includes(built[id]!.generationType) && built[id]!.domain === 'Item').map(({ id }) => id)).toEqual([]);
    expect([built.LifeLeech3!.rolls[0]!.unit, built.LifeRegeneration1!.rolls[0]!.unit]).toEqual([{ divisor: 100 }, { divisor: 60, decimals: 1, rounding: 'down' }]);
  });

  it('knows every handler the description file names', () => {
    expect(unknownHandlers(buildStatIndex(Buffer.from(descriptions!).toString('utf16le')))).toEqual([]);
  });

  it('keeps the keyword links in statsMarkup, each line reading as its plain one without them', () => {
    const mods = Object.entries(built);

    expect(mods.filter(([, mod]) => mod.statsMarkup.length !== mod.stats.length).map(([id]) => id)).toEqual([]);
    expect(mods.filter(([, mod]) => mod.statsMarkup.some((line, i) => shown(line) !== mod.stats[i])).map(([id]) => id)).toEqual([]);
    expect(built.LocalIncreasedPhysicalDamageReductionRatingPercent1?.statsMarkup).toEqual(['(15-26)% increased [Armour|Armour]']);
  });

  it("gives a mod's tags as the game shows them, the ones without a display string left out", () => {
    const names = new Set(Object.values(built).flatMap((mod) => mod.tags));

    expect(built.IncreasedLife5?.tags).toEqual(['Life']);
    expect(built.AddedFireDamage1?.tags).toEqual(['Damage', 'Elemental', 'Fire', 'Attack']);
    // Over half the mods have some (9877 of 18698 on 1.0.0.5.2); every name is a display string, none an id.
    expect(Object.values(built).filter((mod) => mod.tags.length > 0).length).toBeGreaterThan(Object.keys(built).length / 2);
    expect([...names].every((name) => /^[A-Z]/.test(name))).toBe(true);
  });

  it('gives each roll the range its line shows, the range of every ranged affix line', () => {
    // Stored per minute, shown per second.
    expect(built.LifeRegeneration2?.rolls).toEqual([
      { stat: 'base_life_regeneration_rate_per_minute', min: 126, max: 180, displayMin: 2.1, displayMax: 3, unit: { divisor: 60, decimals: 1, rounding: 'down' } },
    ]);
    expect(built.LifeRegeneration2?.stats).toEqual(['(2.1-3) Life Regeneration per second']);
    // A "reduced" line shows the negated value.
    expect(built.ReducedLocalAttributeRequirements1?.rolls[0]).toMatchObject({ min: -15, max: -15, displayMin: 15, displayMax: 15 });

    const affixes = Object.entries(built).filter(([, mod]) => ['Item', 'Flask', 'Unveiled'].includes(mod.domain) && ['Prefix', 'Suffix'].includes(mod.generationType));
    const ranged = affixes.flatMap(([id, mod]) => mod.rolls.filter((roll) => roll.displayMin !== null && roll.displayMin !== roll.displayMax).map((roll) => ({ id, mod, roll })));

    // 2729 on 1.0.0.5.3: every one reads as its line's "(low-high)".
    expect(ranged.length).toBeGreaterThan(2000);
    expect(ranged.filter(({ mod, roll }) => !mod.stats.some((line) => line.includes(`(${roll.displayMin}-${roll.displayMax})`))).map(({ id }) => id)).toEqual([]);
    // Worded apart at its ends ("reduced", "increased"): read through the line the text keeps, its sign kept.
    expect(built.UniqueManaRegeneration31?.stats).toEqual(['30% increased Mana Regeneration Rate']);
    expect(built.UniqueManaRegeneration31?.rolls[0]).toMatchObject({ min: -30, max: 30, displayMin: -30, displayMax: 30 });
  });

  it('marks the mods of domain 30 Bloodforged: suffixes of one name, kept to their items by their tags alone', () => {
    const blood = Object.values(built).filter((mod) => mod.bloodforged);

    // 74 on 1.0.1.2.2.
    expect(blood.length).toBeGreaterThan(50);
    expect(blood.every((mod) => mod.domainId === 30 && mod.generationType === 'Suffix' && mod.name === 'of Blood')).toBe(true);
    expect(Object.values(built).filter((mod) => mod.domainId === 30 && !mod.bloodforged)).toEqual([]);
    expect(blood.filter((mod) => mod.spawnWeights.some(({ tag, weight }) => tag === 'default' && weight > 0))).toEqual([]);
  });

  it('marks the mods of domain 28 desecrated: equipment, jewel and waystone affixes, abyss unique jewel mods', () => {
    const desecrated = Object.values(built).filter((mod) => mod.desecrated);

    // 470 on 1.0.0.5.3: 178 prefixes, 199 suffixes, 93 abyss jewel mods.
    expect(desecrated.length).toBeGreaterThan(400);
    expect(desecrated.every((mod) => mod.domain === 'Unveiled')).toBe(true);
    expect(Object.values(built).filter((mod) => mod.domain === 'Unveiled' && !mod.desecrated)).toEqual([]);
    expect(built.AbyssModHelmUlamanSuffixMarkedEnemyTakeIncreasedDamage?.desecrated).toBe(true);
    // A waystone's: desecration reaches maps too (Preserved Vertebrae).
    expect(built.MapAbyssalOverrun).toMatchObject({ desecrated: true, generationType: 'Prefix' });
    expect(built.MapAbyssalOverrun?.spawnWeights.some((weight) => weight.tag === 'map' && weight.weight > 0)).toBe(true);
    expect(built.IncreasedLife10?.desecrated).toBe(false);
    // No desecrated mod weighs `default` above 0: its tags alone keep it to its items (rolls' canDesecrate).
    expect(desecrated.filter((mod) => mod.spawnWeights.some((weight) => weight.tag === 'default' && weight.weight > 0))).toEqual([]);
  });

  it("gives each mod its domain's number, the unnamed ones too: a waystone's mods are domain 6, a relic's 8", () => {
    const mods = Object.values(built);

    // A named domain is its number's name.
    expect(mods.filter((mod) => mod.domain === 'Item').every((mod) => mod.domainId === 1)).toBe(true);
    expect(mods.filter((mod) => mod.domain === 'Unveiled').every((mod) => mod.domainId === 28)).toBe(true);
    // An unnamed one is its number, as a string beside it. Checked against waystones in the game (patch 1.0.0.5.3).
    expect(built.MapMonsterCritIncrease3).toMatchObject({ domain: '6', domainId: 6, generationType: 'Prefix' });
    expect(built.MapMonsterElementAilmentChance2).toMatchObject({ domain: '6', domainId: 6 });
    expect(built.SanctumAdditionalKeyChance1).toMatchObject({ domain: '8', domainId: 8 });
    expect(mods.filter((mod) => mod.domainId !== null && mod.domain !== String(mod.domainId) && /^\d+$/.test(mod.domain))).toEqual([]);
  });

  it('gives the mods an essence puts on an item the item classes it goes on', () => {
    const withEssence = Object.entries(built).filter(([, mod]) => mod.essenceItemClasses !== undefined);

    // 202 on 1.0.0.5.3, 81 of them from an essence only: no positive spawn weight.
    expect(withEssence.length).toBeGreaterThan(150);
    expect(withEssence.filter(([, mod]) => !mod.spawnWeights.some((weight) => weight.weight > 0)).length).toBeGreaterThan(50);
    expect(built.EssenceLocalRuneAndSoulCoreEffect1?.essenceItemClasses).toEqual(['Gloves', 'Boots']);
    expect(built.EssenceCorruptForTwoEnchantments1?.essenceItemClasses).toEqual(['Belt']);
    expect(built.Strength2?.essenceItemClasses).toContain('Ring');
    // The line an essence's own tooltip shows is not put on an item.
    expect(built.EssenceDisplayAttributes1).not.toHaveProperty('essenceItemClasses');
    expect(built.IncreasedLife10).not.toHaveProperty('essenceItemClasses');
  });

  it('gives the mods a Liquid Emotion puts on a jewel the jewels it goes on, each a jewel of the data', async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    const ids = new Set(((await source.table('BaseItemTypes')) as { Id?: string }[]).map((base) => base.Id));
    const emotions = Object.values(built).flatMap((mod) => mod.liquidEmotionBases ?? []);

    expect(built.CraftedJewelPrefixEffect).toMatchObject({ generationType: 'Suffix', liquidEmotionBases: ['JewelStr', 'JewelDex', 'JewelInt', 'JewelDiamond'].map((jewel) => `Metadata/Items/Jewels/${jewel}`) });
    expect(built.CraftedJewelRadiusFireResistance?.liquidEmotionBases).toEqual(['Metadata/Items/Jewels/JewelRadiusStr']);
    expect(emotions.length).toBeGreaterThan(50);
    expect(emotions.filter((base) => !ids.has(base))).toEqual([]);
    expect(built.IncreasedLife10).not.toHaveProperty('liquidEmotionBases');
  });

  it('gives the mods of ModGrantedSkills the skills they grant, named as an item names them', () => {
    const granting = Object.values(built).filter((mod) => mod.grantedSkills !== undefined);

    // 161 rows on 1.0.0.5.3, each a mod of its own.
    expect(granting.length).toBeGreaterThan(150);
    expect(built.UniqueGrantsHeraldOfAsh1?.grantedSkills).toEqual([
      { gem: 'Metadata/Items/Gems/UniqueSkillGemHeraldOfAsh', name: 'Herald of Ash', icon: 'Art/2DArt/SkillIcons/HeraldOfAshSkill.dds', maxLevel: 20 },
    ]);
    // The skill's name, not its gem's: the gem is "Requiem".
    expect(built.UniqueGrantsRequiemSkill?.grantedSkills?.map((skill) => skill.name)).toEqual(['Compose Requiem']);
    // Most write no line of their own: the "Grants Skill" line is all the game shows of them.
    expect(built.UniqueGrantsHeraldOfAsh1?.stats).toEqual([]);
    expect(built.IncreasedLife10).not.toHaveProperty('grantedSkills');
  });

  it('takes one off a value the description marks subtract_one, as Path of Building does', () => {
    // map_num_extra_stone_circles 2 is "1 Reactivation Runes", the second line of a two-line stat.
    expect(built.EndgamePlayerHideoutStoneCircleAdditionalStoneCircles?.rolls).toEqual([
      { stat: 'map_num_extra_stone_circles', min: 2, max: 2, displayMin: 1, displayMax: 1, unit: null },
    ]);
    expect(built.EndgamePlayerHideoutStoneCircleAdditionalStoneCircles?.stats[0]).toBe(
      'Area contains a Summoning Circle\nArea contains 1 Reactivation Runes',
    );
  });

  it("breaks a two-line stat where the game does, leaving no literal \\n", () => {
    expect(Object.keys(built).filter((id) => built[id]!.stats.some((line) => line.includes('\\n')))).toEqual([]);
    expect(built.JewelRadiusIncLightningColdToFire?.stats).toEqual([
      'Increases and Reductions to\n Cold and Lightning Damage in Radius are transformed to apply to Fire Damage',
    ]);
  });

  it("gives the tier the game's advanced tooltip shows, counted among the tiers that roll on the base", () => {
    // Item-extractor's tags of a Withered Wand and a Ceremonial Robe; the tiers as the game shows them.
    const wand = { modDomain: 'Item', tags: ['chaos_implicit_skill', 'default', 'no_cold_spell_mods', 'no_fire_spell_mods', 'no_lightning_spell_mods', 'no_physical_spell_mods', 'onehand', 'wand'] };
    const robe = { modDomain: 'Item', tags: ['armour', 'body_armour', 'default', 'int_armour'] };

    expect(gameTier(wand, built, 'IncreasedMana1')).toBe(11);
    expect(gameTier(wand, built, 'IncreasedCastSpeed3')).toBe(5);
    expect(gameTier(robe, built, 'LocalIncreasedEnergyShield9')).toBe(3);
  });

  it("gives a Woven Cap's tiers as the game's advanced tooltip does, a desecrated mod's too, through the ladders alone as well", () => {
    const cap = { modDomain: 'Item', tags: ['armour', 'default', 'dex_armour', 'helmet'] };
    const ladders = modLadders(built);
    const tiers = {
      IncreasedLife10: 1,
      IncreasedMana10: 1,
      LocalIncreasedEvasionRatingPercent5: 3,
      ColdResist7: 2,
      AbyssModHelmUlamanSuffixMarkedEnemyTakeIncreasedDamage: 1,
      Intelligence3: 7,
    };

    for (const [id, tier] of Object.entries(tiers)) {
      expect([id, gameTier(cap, built, id), gameTier(cap, ladders, id)]).toEqual([id, tier, tier]);
    }
  });

  it('offers on a wand the affixes that roll there, a family to one mod, as the game builds a magic or rare item', () => {
    const wand = { modDomain: 'Item', tags: ['chaos_implicit_skill', 'default', 'no_cold_spell_mods', 'no_fire_spell_mods', 'no_lightning_spell_mods', 'no_physical_spell_mods', 'onehand', 'wand'] };
    const rare = addableMods(wand, built, [], { rarity: 'rare', itemLevel: 82 });
    const withMana = addableMods(wand, built, ['IncreasedMana1'], { rarity: 'rare', itemLevel: 82 });

    expect(rare).toContain('IncreasedMana1');
    expect(rare.every((id) => ['Prefix', 'Suffix'].includes(built[id]!.generationType))).toBe(true);
    // No other rung of the mana ladder once one is on it, and a magic item has no prefix left.
    expect(withMana.filter((id) => built[id]!.group === 'IncreasedMana')).toEqual([]);
    expect(addableMods(wand, built, ['IncreasedMana1'], { rarity: 'magic', itemLevel: 82 }).some((id) => built[id]!.generationType === 'Prefix')).toBe(false);
    // An item level below a mod's level keeps it out.
    expect(addableMods(wand, built, [], { rarity: 'rare', itemLevel: 1 }).every((id) => built[id]!.spawnLevel <= 1)).toBe(true);
  });

  it("gives a mod all its tags by id, a kind of quality's among them, and marks a roll the game never scales", () => {
    expect(built.IncreasedMana9).toMatchObject({ tags: ['Mana'], tagIds: ['resource', 'mana'] });
    // `defences` has no text of its own: only the ids have it.
    expect(built.LocalIncreasedEnergyShield3?.tagIds).toEqual(['defences', 'energy_shield']);
    expect(built.IncreasedMana9?.rolls[0]).not.toHaveProperty('scalable');
    expect(built.GrantedPassive?.rolls).toMatchObject([{ stat: 'mod_granted_passive_hash', scalable: false }]);
    expect(built.UniqueDealNoElementalDamage1?.rolls).toMatchObject([{ stat: 'deal_no_elemental_damage', scalable: false }]);
  });

  it('takes the level a mod goes on from by its override: the abyss mods from 1, the lowest deflection affixes from 30', () => {
    const overridden = Object.values(built).filter((mod) => mod.spawnLevel !== mod.level);

    // 304 on 1.0.1.2.2: 206 desecrated, 8 affixes of armour, 90 of domain 40.
    expect(overridden).toHaveLength(304);
    expect(built.AbyssMod1HMaceAmanamuPrefixDamageAgainstFullyArmourBrokenEnemies).toMatchObject({ level: 65, spawnLevel: 1 });
    expect(built.EvasionGrantsDeflection1).toMatchObject({ level: 1, spawnLevel: 30 });

    // No body armour of item level 29 or less has a deflection affix on trade (1.0.0.5.3).
    const vest = { modDomain: 'Item', tags: ['armour', 'body_armour', 'default', 'dex_armour'], itemClass: 'Body Armour' };
    const deflection = (itemLevel: number) => addableMods(vest, built, [], { rarity: 'rare', itemLevel }).filter((id) => id.startsWith('EvasionGrantsDeflection'));

    expect([deflection(29), deflection(30)]).toEqual([[], ['EvasionGrantsDeflection1', 'EvasionGrantsDeflection2']]);
  });

  it("gives the twelve bones, and by the Altered Collarbone's tag the Genesis tree's mods on jewellery", () => {
    expect(bones.map(({ name }) => name)).toEqual([
      'Gnawed Jawbone', 'Preserved Jawbone', 'Ancient Jawbone', 'Gnawed Rib', 'Preserved Rib', 'Ancient Rib',
      'Gnawed Collarbone', 'Preserved Collarbone', 'Ancient Collarbone', 'Preserved Cranium', 'Preserved Vertebrae', 'Altered Collarbone',
    ]);
    expect(bones.find(({ name }) => name === 'Gnawed Collarbone')).toMatchObject({ itemClasses: ['Amulet', 'Ring', 'Belt'], maxItemLevel: 64, minModLevel: null, tag: null });
    expect(bones.find(({ name }) => name === 'Ancient Rib')).toMatchObject({ maxItemLevel: null, minModLevel: 40 });
    expect(bones.find(({ name }) => name === 'Altered Collarbone')?.tag).toBe('breach_desecration');

    const offered = (itemClass: string, given?: Bone[]) =>
      addableMods({ modDomain: 'Item', tags: [itemClass.toLowerCase(), 'default'], itemClass }, built, [], { rarity: 'rare', itemLevel: 82, ...(given && { bones: given }) });
    const genesis = (ids: string[]) => ids.filter((id) => id.startsWith('GenesisTree') && built[id]!.desecrated);

    expect(['Ring', 'Amulet', 'Belt'].map((itemClass) => genesis(offered(itemClass)).length)).toEqual([0, 0, 0]);
    // Each of the 36 on one of the three.
    expect(['Ring', 'Amulet', 'Belt'].flatMap((itemClass) => genesis(offered(itemClass, bones)))).toHaveLength(36);
    // Each has its tier, as any desecrated mod: T1 of its own ladder.
    const ring = { tags: ['ring', 'default'], itemClass: 'Ring' };

    expect([gameTier(ring, built, 'GenesisTreeRingMinionPuppetMaster'), gameTier(ring, modLadders(built), 'GenesisTreeRingMinionPuppetMaster', bones)]).toEqual([null, 1]);
    // The bones take nothing from what the spawn weights alone offer.
    expect(offered('Ring').filter((id) => !offered('Ring', bones).includes(id))).toEqual([]);
  });

  it("keeps dat-schema's names of the domains and the generation types, and knows which it leaves out", () => {
    const schema = JSON.parse(readFileSync(join(CACHE_DIR, readPatch(), 'schema.json'), 'utf8')) as TableSchema;
    const named = (names: readonly (string | null)[]) => Object.fromEntries(names.flatMap((name, at) => (name === null ? [] : [[at + 1, name.toUpperCase().replaceAll(' ', '_')]])));
    /** What the schema names otherwise, or beside: a new entry here is a name to look at, whether PoE2's rows fit it. */
    const beside = (name: string, names: readonly (string | null)[]) => Object.entries(schemaEnum(schema, name)).filter(([value, each]) => named(names)[value] !== each).map(([value]) => Number(value));

    expect(schemaEnum(schema, 'ModDomains')).toMatchObject(named(MOD_DOMAINS));
    expect(beside('ModDomains', MOD_DOMAINS)).toEqual([39, 40, 41, 42, 43, 44]);
    expect(schemaEnum(schema, 'ModGenerationType')).toMatchObject(named(MOD_GENERATION_TYPES));
    expect(beside('ModGenerationType', MOD_GENERATION_TYPES)).toEqual([33, 37]);
    // Why: the rows of 33 are Delirium's on a waystone, those of 39 the Incursion arms and legs.
    expect(built.InstilledMapDelirium1?.generationType).toBe('33');
    expect(built.IncursionArm1).toMatchObject({ domain: '39', domainId: 39 });
  });

  // Decoded for this test alone (setup.mjs): not there in an extract of a few packages' tables.
  it.skipIf(!existsSync(join(TABLES_DIR, 'Rarity.json')))("keeps the affix limits and the counts of mods the game's Rarity table has", () => {
    const rows = JSON.parse(readFileSync(join(TABLES_DIR, 'Rarity.json'), 'utf8')) as { Id: string; MinMods: number; MaxMods: number; MaxPrefix: number; MaxSuffix: number }[];

    for (const rarity of Object.keys(AFFIX_LIMITS) as AffixRarity[]) {
      const row = rows.find(({ Id }) => Id.toLowerCase() === rarity)!;

      expect([rarity, AFFIX_LIMITS[rarity], MOD_COUNTS[rarity]]).toEqual([rarity, { prefixes: row.MaxPrefix, suffixes: row.MaxSuffix }, { min: row.MinMods, max: row.MaxMods }]);
    }
  });
});
