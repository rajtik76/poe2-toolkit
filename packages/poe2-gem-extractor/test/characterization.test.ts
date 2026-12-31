/** Characterization test: rebuild gem data from a real GGPK extract and assert it reproduces the deployed golden `gems.json` / `gem_requirements.json` / `gem_scaling.json` 1:1. */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildStatIndex, createCdnSource, schemaEnum, unknownHandlers } from '@poe2-toolkit/ggpk';
import type { TableSchema } from '@poe2-toolkit/ggpk';
import { beforeAll, describe, expect, it } from 'vitest';

import { buildGems, GEM_COLOR, GEM_TOOLTIP_ART, GEM_TYPE, stripBbcode } from '../src/buildGems';
import type { Gem, GemData, GemLevelScaling } from '../src/buildGems';
import { qualityLines } from '../src/quality';
import { plainText } from '../src/text';

const REPO_ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const EXTRACT = process.env.POE2_GGPK_EXTRACT ?? join(REPO_ROOT, '.ggpk-extract');
const GOLDEN = process.env.POE2_DATA_GOLDEN ?? join(REPO_ROOT, '.golden-fixtures/data');
const TABLES_DIR = join(EXTRACT, 'tables/English');
const CACHE_DIR = join(EXTRACT, '.cache');
const GOLDEN_GEMS = join(GOLDEN, 'gems.json');
const GOLDEN_REQS = join(GOLDEN, 'gem_requirements.json');
const GOLDEN_SCALING = join(GOLDEN, 'gem_scaling.json');

/** The build parses every description file a skill scope names (several hundred, stat_descriptions.csd alone tens of MB), close to vitest's 10 s hook default. */
const BUILD_TIMEOUT_MS = 60_000;

function readPatch(): string {
  try {
    return JSON.parse(readFileSync(join(EXTRACT, 'config.json'), 'utf8')).patch as string;
  } catch {
    return process.env.POE2_PATCH ?? '0.0.0.0.0';
  }
}

/**
 * Fields newer than the golden data, compared on their own: the ones that keep the game's keyword links, a skill's
 * first stat set label, the level range from the gem's tier, the skill types and support rules, the support
 * requirement, the ways to get a gem with a default attack's weapon pairs, the name of its skill, its type beside its kind, a lineage support's
 * socket art, a gem's support sockets and its most quality, and the quality bonus as data.
 */
function withoutMarkup<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, function (this: Record<string, unknown>, key, field: unknown) {
      const newer = key === 'markup' || key.endsWith('Markup') || key === 'tierRange' || (key === 'label' && 'levels' in this)
        || key === 'skillTypes' || key === 'supportRule' || key === 'supportRequirement'
        || key === 'origins' || key === 'ascendancies' || key === 'weaponPairs' || key === 'skillName'
        || key === 'socketArt' || key === 'maxSupportSockets' || key === 'maxQuality' || key === 'hash' || key === 'qualityBonuses' || (key === 'type' && 'kind' in this);

      return newer ? undefined : field;
    }),
  ) as T;
}

/** The gems whose progression has one level above 1 (`FixedLevel8` and the like). */
const FIXED_LEVELS: Readonly<Record<string, number>> = {
  'Metadata/Items/Gems/SkillGemCastOnMeleeKill': 8,
  'Metadata/Items/Gems/SkillGemCastOnMeleeStun': 8,
  'Metadata/Items/Gem/SkillGemHydra': 8,
  'Metadata/Items/Gems/SkillGemCastWhenStunned': 11,
  'Metadata/Items/Gems/SkillGemCastWhenDamageTaken': 11,
  'Metadata/Items/Gems/SkillGemCastWhileChannelling': 11,
  'Metadata/Items/Gems/SkillGemCastOnDeath': 14,
  'Metadata/Items/Gem/SkillGemPinnacleOfPower': 20,
};

function available(): boolean {
  return existsSync(join(TABLES_DIR, 'SkillGems.json')) && existsSync(GOLDEN_GEMS) && existsSync(GOLDEN_REQS) && existsSync(GOLDEN_SCALING);
}

describe.skipIf(!available())('gems 1:1 against the deployed golden', () => {
  let built: GemData;
  let goldenGems: Record<string, Gem>;
  /** The description files the build read, by path. */
  const descriptions = new Map<string, Uint8Array>();
  let goldenReqs: GemData['requirements'];
  let goldenScaling: GemData['scaling'];

  beforeAll(async () => {
    const source = await createCdnSource({ patch: readPatch(), cacheDir: CACHE_DIR, tablesDir: TABLES_DIR });
    built = await buildGems({
      table: (name) => source.table(name),
      file: async (path) => {
        const bytes = await source.file(path);

        if (bytes !== null && path.toLowerCase().endsWith('.csd')) {
          descriptions.set(path, bytes);
        }

        return bytes;
      },
    });
    const gems = JSON.parse(readFileSync(GOLDEN_GEMS, 'utf8')) as Record<string, Gem>;
    // A golden from before the gems were keyed by their whole ids has the last part of each.
    const byId = <T>(file: string): Record<string, T> =>
      Object.fromEntries(Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, T>).map(([key, value]) => [gems[key]!.itemId, value]));

    goldenGems = byId<Gem>(GOLDEN_GEMS);
    goldenReqs = byId<GemData['requirements'][string]>(GOLDEN_REQS);
    goldenScaling = byId<GemData['scaling'][string]>(GOLDEN_SCALING);
  }, BUILD_TIMEOUT_MS);

  it("gives each gem the game's number of its item", () => {
    const numbers = new Map((JSON.parse(readFileSync(join(TABLES_DIR, 'BaseItemTypes.json'), 'utf8')) as { Id: string; HASH32: number }[]).map((row) => [row.Id, row.HASH32]));

    expect(Object.values(built.gems).filter((gem) => gem.hash !== numbers.get(gem.itemId))).toEqual([]);
  });

  it("names a gem's type as the game does, a meta gem's kind kept as spirit", () => {
    const schema = JSON.parse(readFileSync(join(CACHE_DIR, readPatch(), 'schema.json'), 'utf8')) as TableSchema;
    const upper = Object.fromEntries(Object.entries(GEM_TYPE).map(([value, name]) => [value, name.toUpperCase()]));

    expect(schemaEnum(schema, 'GemTypes')).toEqual(upper);
    expect(schemaEnum(schema, 'Attributes')).toEqual({ 1: 'STRENGTH', 2: 'DEXTERITY', 3: 'INTELLIGENCE', 4: 'NONE' });
    expect(GEM_COLOR).toEqual({ 1: 'r', 2: 'g', 3: 'b', 4: 'w' });

    const gems = Object.values(built.gems);

    expect(built.gems['Metadata/Items/Gems/SkillGemBlasphemy']).toMatchObject({ type: 'meta', kind: 'spirit' });
    expect(gems.filter((gem) => (gem.type === 'meta') !== (gem.kind === 'spirit') || (gem.type !== 'meta' && gem.type !== gem.kind))).toEqual([]);
    // 49 released on 1.0.0.5.3.
    expect(gems.filter((gem) => gem.type === 'meta')).toHaveLength(49);
  });

  it("knows every handler the skills' description files name", () => {
    // Several hundred files, the skills' own among them.
    expect(descriptions.size).toBeGreaterThan(300);
    expect([...descriptions].flatMap(([path, bytes]) => unknownHandlers(buildStatIndex(Buffer.from(bytes).toString('utf16le'))).map((name) => `${path}: ${name}`))).toEqual([]);
  });

  // Decoded for tooltip-extractor: not there in an extract of gem-extractor's tables alone.
  it.skipIf(!existsSync(join(TABLES_DIR, 'ItemFrameType.json')))("draws the separator of the game's gem frame", () => {
    const frames = JSON.parse(readFileSync(join(TABLES_DIR, 'ItemFrameType.json'), 'utf8')) as { Id?: string; Separator?: string }[];

    expect(frames.find(({ Id }) => Id === 'Gem')?.Separator).toBe(GEM_TOOLTIP_ART.separator);
  });

  it("gives a gem a base's implicit grants its base as an origin: a Parrying Dagger's Parry among them", () => {
    const origins = (keys: string[]) => keys.map((key) => built.gems[key]?.origins);

    expect(origins(['Metadata/Items/Gem/SkillGemParryDagger', 'Metadata/Items/Gem/SkillGemParrySwordTwoHand'])).toEqual([['itemBase'], ['itemBase']]);
    expect(origins(['Metadata/Items/Gem/SkillGemParry', 'Metadata/Items/Gem/SkillGemParrySword', 'Metadata/Items/Gem/SkillGemShieldBlock', 'Metadata/Items/Gem/SkillGemPlayerDefaultSpearThrow', 'Metadata/Items/Gems/SkillGemShrapnelTrap'])).toEqual(Array.from({ length: 5 }, () => ['itemBase', 'weapon']));
    // The quarterstaff's: no table gives it.
    expect(origins(['Metadata/Items/Gem/SkillGemParryQuarterstaff'])).toEqual([[]]);
  });

  it('reproduces every gem', () => {
    // The golden data counts the rows of a level progression: 1 for the eight gems of one fixed level.
    const golden = Object.fromEntries(Object.entries(goldenGems).map(([key, gem]) => {
      const level = FIXED_LEVELS[key];

      return [key, level === undefined ? gem : { ...gem, minLevel: level, maxLevel: level }];
    }));

    expect(withoutMarkup(built.gems)).toEqual(withoutMarkup(golden));
  });

  it("gives a gem the tier Path of Building shows, from the column dat-schema calls CraftingLevel", () => {
    // PoB 1.0 export: Arc Tier 5, Blade Vortex Tier 11; it hides the tier of a lineage gem, which has none here.
    expect(built.gems['Metadata/Items/Gems/SkillGemArc']?.tier).toBe(5);
    expect(built.gems['Metadata/Items/Gems/SkillGemBladeVortex']?.tier).toBe(11);
    expect(Object.values(built.gems).filter((gem) => gem.lineage && gem.tier !== null)).toEqual([]);
  });

  it("gives a support the points it takes of the character's support gem capacity, as poe2db shows them", () => {
    const byName = (name: string): Gem | undefined => Object.values(built.gems).find((gem) => gem.name === name);

    expect(byName('Ice Bite I')?.supportRequirement).toEqual({ str: 0, dex: 0, int: 5 });
    // A 50% Strength weight still takes 5.
    expect(byName("Greatwolf's Bane")?.supportRequirement).toEqual({ str: 5, dex: 0, int: 0 });
    // No row on poe2db: a lineage support that weighs no attribute, and a Kalguuran one.
    expect(byName("Seraph's Heart")?.supportRequirement).toBeNull();
    expect(byName('Runic Infusion')?.supportRequirement).toBeNull();
    expect(Object.values(built.gems).filter((gem) => gem.kind !== 'support' && gem.supportRequirement !== null)).toEqual([]);
    // Only two weigh two attributes, both without a SupportGems row (no icon, family or lineage flag), so nothing in the
    // game shows their row to check against: they take 5 of each.
    expect(Object.values(built.gems).filter((gem) => {
      const taken = gem.supportRequirement;

      return taken !== null && [taken.str, taken.dex, taken.int].filter(Boolean).length > 1;
    }).map((gem) => [gem.name, gem.supportRequirement])).toEqual([
      ['Enervation', { str: 0, dex: 5, int: 5 }],
      ['Chance to Freeze', { str: 0, dex: 5, int: 5 }],
    ]);
  });

  it('gives each gem the ways to get it, as the game showed them', () => {
    const origins = (key: string): string[] | undefined => built.gems[key]?.origins;

    // In the uncut support gem's list in the game, and not: Ballistics, Ancestral Aid and Daze are not, nor the old Fire,
    // Cold and Lightning Penetration the game now names Elemental Penetration too.
    expect(origins('Metadata/Items/Gems/SupportGemIceBite')).toEqual(['uncut']);
    expect(origins('Metadata/Items/Gems/SupportGemElementalPenetration')).toEqual(['uncut']);
    expect(['Metadata/Items/Gems/SupportGemAccelerationThree', 'Metadata/Items/Gem/SupportGemAncestralAid', 'Metadata/Items/Gems/SupportGemDiscombobulate', 'Metadata/Items/Gems/SupportGemFirePenetration'].map(origins))
      .toEqual([[], [], [], []]);
    // poe2db: "Bleed I, II, III, and IV: Can no longer be obtained" (1.0.0).
    expect(origins('Metadata/Items/Gems/SupportGemLacerate')).toEqual([]);
    expect(origins('Metadata/Items/Gem/SupportGemSeraphsHeart')).toEqual(['lineage']);
    expect(origins('Metadata/Items/Gem/SkillGemAscendancyMeditate')).toEqual(['passive']);
    expect(origins('Metadata/Items/Gems/SkillGemDarkPact')).toEqual(['itemBase']);
    expect(origins('Metadata/Items/Gem/SkillGemPlayerDefault1HMace')).toEqual(['weapon']);
    // A Kalguuran skill and support, crafted from Remnants since 0.5.0.
    expect([origins('Metadata/Items/Gems/SkillGemFrostflameNova'), origins('Metadata/Items/Gems/SupportGemRunicInfusion')]).toEqual([['remnant'], ['remnant']]);
    // Bind Spectre is cut; the gem binding a monster makes of it is not.
    expect([origins('Metadata/Items/Gems/SkillGemBindSpectre'), origins('Metadata/Items/Gems/SkillGemSummonSpectre')]).toEqual([['uncut'], ['fromGem']]);
    expect(Object.values(built.gems).filter((gem) => gem.origins.length === 0).length).toBeLessThan(200);
  });

  it("names a skill gem's skill as an item that grants it names it", () => {
    expect(built.gems['Metadata/Items/Gems/SkillGemSkeletalWarriorWeaponSkill']?.skillName).toBe('Skeletal Warrior Minion');
    expect(built.gems['Metadata/Items/Gem/SkillGemCrossbowRequiem']?.skillName).toBe('Compose Requiem');
    expect(built.gems['Metadata/Items/Gem/SkillGemManaDrain']?.skillName).toBe('Mana Drain');
    expect(Object.values(built.gems).filter((gem) => gem.kind === 'support' && gem.skillName !== null)).toEqual([]);
  });

  it("tells same-named default attacks apart by their weapon pairs", () => {
    const pairs = (key: string): string[] | undefined => built.gems[key]?.weaponPairs.map((pair) => `${pair.mainHand} + ${pair.offHand}`);

    expect([pairs('Metadata/Items/Gem/SkillGemPlayerDefaultClaw'), pairs('Metadata/Items/Gem/SkillGemPlayerDefaultClawClaw')]).toEqual([['Claw + Any', 'Unarmed + Claw'], ['Claw + Claw']]);
    expect([pairs('Metadata/Items/Gem/SkillGemPlayerDefault1HSword'), pairs('Metadata/Items/Gem/SkillGemPlayerDefaultSwordShield')]).toEqual([
      ['One Hand Sword + Unarmed', 'Unarmed + One Hand Sword', 'Unarmed + Two Hand Sword'],
      ['One Hand Sword + Any'],
    ]);
    expect([pairs('Metadata/Items/Gem/SkillGemPlayerDefaultSpear'), pairs('Metadata/Items/Gem/SkillGemPlayerDefaultSpearOffHand')]).toEqual([['Spear + Unarmed'], ['Spear + Any']]);
    // Every gem with weapon pairs is a weapon's default attack, and every default attack has them.
    expect(Object.values(built.gems).filter((gem) => (gem.weaponPairs.length > 0) !== gem.origins.includes('weapon'))).toEqual([]);
  });

  it('gives every lineage support its flavour text, and the one other support that has one', () => {
    const lineage = Object.values(built.gems).filter((gem) => gem.lineage);

    expect(lineage.filter((gem) => gem.flavourText === null)).toEqual([]);
    // poe2db shows it on Ahuana's Aid too, though Path of Building takes only a lineage gem's.
    expect(Object.values(built.gems).filter((gem) => !gem.lineage && gem.flavourText).map((gem) => gem.name)).toEqual(["Ahuana's Aid"]);
    expect(Object.values(built.gems).find((gem) => gem.name === "Ahuana's Aid")?.flavourText).toBe(
      'There is no battle you must face alone.\nThe greatest feats of strength are made\nwhen we rise to the challenge, together.',
    );
  });

  it('gives a cooldown skill the uses it stores', () => {
    const uses = Object.entries(built.scaling).filter(([, entry]) => entry.levels.some((level) => (level.storedUses ?? 0) > 1));

    expect(built.scaling['Metadata/Items/Gem/SkillGemExplosiveGrenade']?.levels[0]).toMatchObject({ storedUses: 3, cooldown: 5 });
    expect(uses.length).toBeGreaterThan(20);
  });

  it('gives a support its families and a skill gem none', () => {
    expect(built.gems['Metadata/Items/Gems/SupportGemExpand']?.families).toEqual([
      { id: 'Seal', name: 'Seal' },
      { id: 'IncreasedAreaOfEffect', name: 'Increased Area of Effect' },
    ]);
    expect(Object.values(built.gems).filter((gem) => gem.kind !== 'support' && gem.families.length)).toEqual([]);
  });

  it("gives a skill its weapon requirement, the game's own text or the classes' categories", () => {
    expect(built.gems['Metadata/Items/Gems/SkillGemLeapSlam']?.weaponRequirement).toEqual({
      id: 'Any Mace',
      itemClasses: ['One Hand Mace', 'Two Hand Mace'],
      text: 'One Hand Mace, Two Hand Mace',
      textMarkup: '[Mace|One Hand Mace], [Mace|Two Hand Mace]',
    });
    expect(built.gems['Metadata/Items/Gems/SkillGemShieldCharge']?.weaponRequirement).toEqual({
      id: 'Any ArmouredShield',
      itemClasses: ['TowerShield', 'Targe', 'CrestShield'],
      text: 'Armoured Shield',
      textMarkup: '[ArmouredShield|Armoured Shield]',
    });
    expect(Object.values(built.gems).filter((gem) => gem.weaponRequirement && !gem.weaponRequirement.text)).toEqual([]);
  });

  it('gives a skill its types and a support its rule, as Path of Building exports them', () => {
    const gems = Object.values(built.gems);

    expect(gems.filter((gem) => (gem.kind === 'support') !== (gem.supportRule !== null))).toEqual([]);
    expect(gems.filter((gem) => (gem.kind === 'support') === (gem.skillTypes !== null))).toEqual([]);
    expect(built.gems['Metadata/Items/Gem/SupportGemStripAway']?.supportRule).toEqual({
      requires: ['Hit', 'Spell', 'DamageOverTime', 'Attack'],
      excludes: [],
      adds: [],
      addsMinion: [],
      gemsOnly: false,
      ignoreMinionTypes: false,
    });
    // An expression with operators, kept in the game's order: PoB's excludeSkillTypes for Prolonged Duration III.
    const prolonged = built.gems['Metadata/Items/Gems/SupportGemPersistenceThree']!.supportRule!;

    expect(prolonged.excludes).toEqual(['Cooldown', 'SupportedByDurationThree', 'NOT', 'AND', 'UsedByProxy', 'Persistent', 'Vaal', 'Triggered', 'CannotHaveCooldown']);
    expect(prolonged.adds).toEqual(['Cooldown', 'SupportedByDurationThree']);
    expect(built.gems['Metadata/Items/Gems/SkillGemHeraldOfIce']?.skillTypes?.types).toEqual(expect.arrayContaining(['Attack', 'Hit', 'Herald']));
    // A skill a support grants has types of its own: Charged Mark's triggered skill, no name, a Spell and a Hit.
    const triggered = built.scaling['Metadata/Items/Gems/SupportGemChargedMark']!.grantedSkills.find((skill) => !skill.support)!;

    expect([triggered.name, triggered.supportRule]).toEqual([null, null]);
    expect(triggered.skillTypes?.types).toEqual(expect.arrayContaining(['Spell', 'Hit', 'Triggered']));
    expect(Object.values(built.scaling).flatMap((entry) => entry.grantedSkills).filter((skill) => skill.support !== (skill.supportRule !== null))).toEqual([]);
  });

  it('keys every gem by the whole id of its item, whose folder differs from gem to gem', () => {
    expect(Object.entries(built.gems).filter(([key, gem]) => gem.itemId !== key)).toEqual([]);
    expect(built.gems['Metadata/Items/Gem/SkillGemParry']?.itemId).toBe('Metadata/Items/Gem/SkillGemParry');
    expect(built.gems['Metadata/Items/Gems/SkillGemIceNova']?.itemId).toBe('Metadata/Items/Gems/SkillGemIceNova');
    expect(built.gems['Metadata/items/Gems/SkillGemStaffConsecrate']?.itemId).toBe('Metadata/items/Gems/SkillGemStaffConsecrate');
  });

  it('gives every gem its item art', () => {
    expect(Object.values(built.gems).filter((gem) => !gem.itemArt?.startsWith('Art/2DItems/'))).toEqual([]);
  });

  it('trims every description, which the game sometimes ends in a space', () => {
    expect(Object.values(built.gems).filter((gem) => gem.description !== null && gem.description !== gem.description.trim())).toEqual([]);
  });

  it("gives every lineage support its own socket art, and a skill or meta gem five support sockets", () => {
    const gems = Object.values(built.gems);

    expect(gems.filter((gem) => (gem.socketArt !== null) !== gem.lineage).map((gem) => gem.name)).toEqual([]);
    expect(gems.find((gem) => gem.name === "Zarokh's Revolt")?.socketArt).toEqual({
      backing: 'Art/2DArt/UIImages/InGame/SkillPanel/Lineage/ZarokhsRevoltBacking',
      item: 'Art/2DArt/UIImages/InGame/SkillPanel/Lineage/ZarokhsRevoltItem',
    });
    expect(gems.filter((gem) => gem.maxSupportSockets !== (gem.type === 'support' ? 0 : 5)).map((gem) => gem.name)).toEqual([]);
  });

  it("gives the Kalguuran supports' limits as the game's keyword popup lists them", () => {
    // "Level 1+: 1, Level 17+: 2, Level 33+: 3, Level 45+: 4, Level 65+: 5, Level 80+: 6".
    expect(built.kalguuranSupportLimits.map(({ level, count }) => [level, count])).toEqual([[1, 1], [17, 2], [33, 3], [45, 4], [65, 5], [80, 6]]);
  });

  it('names the ascendancy that grants a skill, and none for a gem', () => {
    const ascendancies = (key: string) => built.gems[key]?.ascendancies;

    // An item base and a unique give these too.
    expect(ascendancies('Metadata/Items/Gems/SkillGemExsanguinate')).toEqual([{ id: 'Witch2', name: 'Blood Mage' }]);
    expect(ascendancies('Metadata/Items/Gem/SkillGemAscendancyLifeRemnants')).toEqual([{ id: 'Witch2', name: 'Blood Mage' }]);
    expect(ascendancies('Metadata/Items/Gems/SkillGemArc')).toEqual([]);
    // Every skill a passive grants is an ascendancy's; the placeholder ones are of an unreleased ascendancy.
    expect(Object.values(built.gems).filter((gem) => gem.origins.includes('passive') !== (gem.ascendancies.length > 0) && !gem.name.startsWith('[DNT')).map((gem) => gem.name)).toEqual([]);
  });

  it("gives a granted skill's sockets by its level", () => {
    expect(built.grantedSkillSockets.map(({ level, count }) => [level, count])).toEqual([[1, 2], [10, 3], [15, 4], [20, 5]]);
  });

  it('marks lineage gems, all of them supports', () => {
    const lineage = Object.values(built.gems).filter((gem) => gem.lineage);

    expect(lineage.length).toBeGreaterThan(50);
    expect(lineage.every((gem) => gem.kind === 'support')).toBe(true);
  });

  it('reproduces the per-level requirement curves exactly', () => {
    expect(built.requirements).toEqual(goldenReqs);
    // The level progression says 0 for a support: there the skill's own level counts.
    expect(Object.values(built.requirements['Metadata/Items/Gem/SkillGemPinnacleOfPower']!.levels)[0]!.requiredLevel).toBe(60);
  });

  it('reproduces the tooltip scaling exactly', () => {
    // The golden data predates the costs of 0 and their rounding, and the lines a set's
    // file hides (#107), a later set's damage added to the first's: left out on both sides, and held to the game in tooltip-extractor's gameTooltips.
    const CHANGED = /Dual Wielding|Modifiers to Attack speed|previous Ember|^Ice Crystal has|^Impact radius is|^Fires \d+ Arrows|^Fires \(.*\) Arrows|^Empowered Spells Gain/;
    const RESET = new Set(['Earthrend', 'Parry', 'Forge of the Molten One', 'Conduit of the Stormy Seas', 'Tempest of the Snowy Peaks', 'Projectile', 'Blood Ground']);
    const same = (value: unknown): unknown => JSON.parse(JSON.stringify(value, (key, field: unknown) => {
      if (key === 'costs' || key === 'addedAttackTime') {
        return undefined;
      }

      // Skills whose later set has no label, which is left out now, or one row for all levels, which holds for each now.
      if (key === 'additionalStatSets') {
        const kept = (field as { label: string; attackDamage: unknown }[]).filter((set) => !RESET.has(set.label)).map((set) => ({ ...set, attackDamage: undefined }));

        return kept.length > 0 ? kept : undefined;
      }

      return key === 'stats' ? (field as (string | { text: string })[]).filter((line) => !CHANGED.test(typeof line === 'string' ? line : line.text)) : field;
    }));
    // It predates the fix of a further skill's name too, which carried the game's marks: compared as fixed.
    const fixed = Object.fromEntries(Object.entries(goldenScaling).map(([key, entry]) => [
      key,
      { ...entry, grantedSkills: entry.grantedSkills.map((skill) => ({ ...skill, name: skill.name === null ? null : plainText(skill.name) })) },
    ]));

    expect(same(withoutMarkup(built.scaling))).toEqual(same(withoutMarkup(fixed)));
  });

  it('gives the level range from the gem\'s tier, as poe2db shows it', () => {
    // poe2db: Essence Drain, Tier 3, "Level: (3-20)", "Cost: (7-57) Mana", "Deals (8-138) to (16-257) Chaos Damage".
    const drain = built.scaling['Metadata/Items/Gems/SkillGemEssenceDrain']!.tierRange!;

    expect([drain.from, drain.to]).toEqual([3, 20]);
    expect(drain.costs.map((cost) => cost.text)).toEqual(['(7-57) Mana']);
    expect(drain.stats[0]).toBe('Deals (8-138) to (16-257) Chaos Damage');
    expect(built.scaling['Metadata/Items/Gems/SkillGemArc']?.tierRange?.from).toBe(5);
    // A gem whose tier is its first level, or with none, has the range from level 1 only.
    const firstTier = Object.entries(built.gems).find(([, gem]) => gem.tier === 1)![0];

    expect(built.scaling[firstTier]?.tierRange).toBeUndefined();
    expect(Object.entries(built.scaling).filter(([key, entry]) => entry.tierRange && !built.gems[key]?.tier)).toEqual([]);
  });

  it('reads the image of a support\'s context as its word in a name, the image kept apart', () => {
    const growth = built.scaling['Metadata/Items/Gems/SupportGemExplosiveGrowthTwo'] ?? Object.values(built.scaling).find((entry) => entry.grantedSkills.some((skill) => skill.nameMarkup));
    const marked = Object.values(built.scaling).flatMap((entry) => entry.grantedSkills).filter((skill) => skill.nameMarkup);

    expect(growth).toBeDefined();
    expect(marked.filter((skill) => skill.nameMarkup!.includes('<<support_context_')).length).toBe(28);
    expect(marked.filter((skill) => skill.name?.includes('<<'))).toEqual([]);
    expect(marked.map((skill) => [skill.name, skill.nameMarkup])).toContainEqual([
      'Accelerated Growth (Spell)',
      'Accelerated Growth (<<support_context_spell>>)',
    ]);
  });

  it("names each skill by its first stat set's label, as the game names its tab", () => {
    const trap = built.scaling['Metadata/Items/Gems/SkillGemFreezingTrap']!;

    // The game's tabs: "Throw" (the gem's own skill), "Freezing Trap" (sets "Primary Explosion", "Small Explosions").
    expect(trap.label).toBe('Throw');
    expect(trap.grantedSkills.map((skill) => [skill.name, skill.label])).toEqual([
      ['Freezing Trap', 'Primary Explosion'],
      ['Ice Fragments', expect.any(String)],
    ]);
    expect(built.scaling['Metadata/Items/Gems/SkillGemEssenceDrain']?.label).toBe('Projectile');
    // A label with a keyword link reads plain, the link kept apart.
    const skills = Object.values(built.scaling).flatMap((entry) => [entry, ...entry.grantedSkills]);

    expect(skills.filter((skill) => skill.label.includes('['))).toEqual([]);
    expect(skills.filter((skill) => skill.labelMarkup).map((skill) => [skill.label, skill.labelMarkup])).toContainEqual([
      'Malignant Growth (S)',
      'Malignant Growth ([Matching|S])',
    ]);
    expect(Object.values(built.scaling).filter((entry) => !entry.label)).toEqual([]);
    // A set labelled Hidden is not on the tooltip, nor names its tab.
    expect(skills.filter((skill) => skill.label === 'Hidden')).toEqual([]);
  });

  it("keeps the game's keyword links beside every text the player reads, each only where it has one", () => {
    const arc = built.gems['Metadata/Items/Gems/SkillGemArc']!;
    const leap = built.gems['Metadata/Items/Gems/SkillGemLeapSlam']!;
    const scaling = built.scaling['Metadata/Items/Gems/SkillGemArc']!;

    expect(arc.tagsMarkup).toContain('[Spell]');
    expect(arc.descriptionMarkup).toMatch(/\[[^\]]+\]/);
    expect(leap.weaponRequirement?.textMarkup).toMatch(/\[Mace\|One Hand Mace\]/);
    expect(scaling.range?.statsMarkup?.some((line) => /\[[^\]]+\]/.test(line))).toBe(true);
    expect(scaling.levels[0]?.stats.some((line) => line.markup !== undefined)).toBe(true);
    // No text shows its links: each markup field reads as its plain one once the links are dropped.
    const gems = Object.values(built.gems);
    const skills = Object.values(built.scaling).flatMap((entry) => [entry, ...entry.grantedSkills]);
    const pairs: [string | null | undefined, string | undefined][] = [
      ...gems.flatMap((gem) => [
        [gem.description, gem.descriptionMarkup],
        [gem.weaponRequirement?.text, gem.weaponRequirement?.textMarkup],
        ...gem.tags.map((tag, i) => [tag, gem.tagsMarkup?.[i]] as [string, string | undefined]),
      ] as [string | null | undefined, string | undefined][]),
      ...skills.flatMap((skill) => [
        ...skill.levels.flatMap((level) => [...level.stats, ...level.qualityStats].map((line) => [line.text, line.markup] as [string, string | undefined])),
        ...(skill.range?.stats ?? []).map((line, i) => [line, skill.range?.statsMarkup?.[i]] as [string, string | undefined]),
        ...skill.qualityRange.map((line, i) => [line, skill.qualityRangeMarkup?.[i]] as [string, string | undefined]),
      ]),
    ];

    expect(pairs.filter(([plain, markup]) => markup !== undefined && stripBbcode(markup) !== plain)).toEqual([]);
    expect(pairs.filter(([, markup]) => markup !== undefined && !/\[[^\]]+\]/.test(markup)).length).toBeLessThan(pairs.length);
  });

  it('gives the further skills a gem grants, in the order the game lists them', () => {
    const parry = built.scaling['Metadata/Items/Gem/SkillGemArcaneParry']!;
    const pounce = built.scaling['Metadata/Items/Gems/SkillGemWolfPounce']!;

    expect(parry.grantedSkills.map(({ id, name, support }) => ({ id, name, support }))).toEqual([
      { id: 'ArcaneParryExplosionPlayer', name: 'Arcane Wave', support: false },
    ]);
    expect(parry.grantedSkills[0]?.levels.length).toBeGreaterThan(20);
    // A granted support has no name of its own; Pounce lists it last.
    expect(pounce.grantedSkills.map((skill) => skill.name)).toEqual([null, "Predator's Mark", 'Summon Wolf']);
    expect(pounce.displayOrder).toEqual([0, 2, 3, 1]);
    expect(built.scaling['Metadata/Items/Gem/SkillGemBlackPowderBlitz']?.displayOrder).toEqual([1, 0]);
    expect(Object.values(built.scaling).flatMap((entry) => entry.grantedSkills).filter((skill) => !skill.levels.length)).toEqual([]);
  });

  it("gives an attack's speed, time and damage against its weapon, as Path of Building's skill data", () => {
    const level = (key: string, gemLevel: number): GemLevelScaling | undefined =>
      built.scaling[key]?.levels.find((entry) => entry.level === gemLevel);

    // PoB: LeapSlamPlayer [9] baseMultiplier 2.12; ShieldChargePlayer [9] attackTime 600, baseMultiplier 0.55, Collision 1.31.
    expect(level('Metadata/Items/Gems/SkillGemLeapSlam', 9)).toMatchObject({ attackDamage: 212, attackTime: null });
    expect(level('Metadata/Items/Gems/SkillGemShieldCharge', 9)).toMatchObject({ attackDamage: 55, attackTime: 0.6 });
    expect(level('Metadata/Items/Gems/SkillGemShieldCharge', 9)?.additionalStatSets?.map((set) => [set.label, set.attackDamage])).toEqual([['Collision', 131]]);
    // poe2db: Forge Hammer's Fissures deal 132% of base at level 9, their own multiplier, not added to Impact's 337%.
    expect(level('Metadata/Items/Gem/SkillGemForgeHammer', 9)?.attackDamage).toBe(337);
    expect(level('Metadata/Items/Gem/SkillGemForgeHammer', 9)?.additionalStatSets?.map((set) => set.attackDamage)).toEqual([132]);
    expect(Object.values(built.scaling).filter((entry) => entry.levels.some((gemLevel) => gemLevel.attackSpeed)).length).toBeGreaterThan(100);
  });

  it('gives the tooltip numbers over the level range, as Path of Building shows them', () => {
    const charge = built.scaling['Metadata/Items/Gems/SkillGemShieldCharge']?.range;

    expect(built.scaling['Metadata/Items/Gems/SkillGemArc']?.range?.costs).toEqual([{ resource: 'Mana', from: 8, to: 81, text: '(8-81) Mana' }]);
    expect(charge).toMatchObject({ attackDamage: { from: 30, to: 94 }, attackTime: { from: 0.6, to: 0.6 } });
    expect(charge?.additionalStatSets?.map((set) => [set.label, set.attackDamage])).toEqual([['Collision', { from: 70, to: 254 }]]);
    expect(built.scaling['Metadata/Items/Gem/SkillGemArcaneParry']?.grantedSkills[0]?.range?.attackDamage).toEqual({ from: 110, to: 398 });
    expect(built.scaling['Metadata/Items/Gem/SkillGemExplosiveGrenade']?.range).toMatchObject({ cooldown: { from: 5, to: 5 }, storedUses: { from: 3, to: 3 } });
  });

  it("words a quality bonus as the game picks it, with the level's value where the line shows a stat of the skill", () => {
    const at = (key: string, level: number): GemLevelScaling | undefined => built.scaling[key]?.levels.find((entry) => entry.level === level);

    // The seconds between stages are the skill's, by level; Path of Building prints 0 there.
    expect(at('Metadata/Items/Gems/SkillGemArcticArmour', 1)?.qualityRange).toEqual(['Gains a Stage every 1.25 seconds, up to a maximum of (0-1) Stages']);
    expect(at('Metadata/Items/Gems/SkillGemArcticArmour', 20)?.qualityRange).toEqual(['Gains a Stage every 0.73 seconds, up to a maximum of (0-1) Stages']);
    expect(built.scaling['Metadata/Items/Gems/SkillGemArcticArmour']?.qualityRange).toEqual(['Gains a Stage every 0.73 seconds, up to a maximum of (0-1) Stages']);
    // GGG's own wording for a bonus alone stays, as poe2db shows it.
    expect(built.scaling['Metadata/Items/Gems/SkillGemDetonateDead']?.qualityRange).toEqual(['+(0-0.4) metres to explosion radius']);
    expect(built.scaling['Metadata/Items/Gems/SkillGemEarthquake']?.qualityRange[0]).toBe('+(0-2) to Jagged Ground patch Limit');
    // Two bonuses one line words together make that one line, as poe2db shows Pounce's Predator's Mark.
    expect(built.scaling['Metadata/Items/Gems/SkillGemWolfPounce']?.grantedSkills.find((skill) => skill.id === 'WolfPounceMarkPlayer')?.qualityRange).toEqual([
      'Marked target takes (0-1)% increased damage for each of its enemies within 6 metres of it, up to (0-15)%',
    ]);
    // No quality line keeps a stat of the skill at 0.
    const lines = Object.values(built.scaling).flatMap((entry) => [entry, ...entry.grantedSkills]).flatMap((skill) => skill.qualityRange);

    expect(lines.filter((line) => / 0 seconds|up to 0\b/.test(line))).toEqual([]);
  });

  it("renders a turn rate as the seconds a turn takes, as PyPoE's handler does", () => {
    // blade_vortex_blade_rotation_degrees_per_second 540, through degrees_per_second_to_degrees_2dp_if_required: 360 / 540.
    expect(built.scaling['Metadata/Items/Gems/SkillGemBladeVortex']?.levels[0]?.additionalStatSets?.[0]?.stats.map((line) => line.text))
      .toContain('Blades orbit you every 0.67 seconds');
  });

  it('works a quality bonus out as the game shows it, copied from its tooltips (1.0.1.2.2)', () => {
    const at = (key: string, level: number, quality: number) =>
      qualityLines(built.scaling[key]!.qualityBonuses!, level, quality).filter(({ set }) => set === 0).map(({ set, bonus, own, total }) => ({ set, bonus: bonus.map(plainText), own: own.map(plainText), total: total.map(plainText) }));
    const alone = (bonus: string, total: string) => [{ set: 0, bonus: [bonus], own: [], total: [total] }];

    // Added to the skill's own line. Mantra of Destruction's -1.15 Combo keeps its integer part.
    expect(at('Metadata/Items/Gems/SkillGemArc', 17, 20)).toEqual([{ set: 0, bonus: ['Chains +2(0-2) times'], own: ['Chains 8 times'], total: ['Chains 10 times'] }]);
    expect(at('Metadata/Items/Gem/SkillGemMantraOfDestruction', 19, 23)).toMatchObject([{ own: ['Requires 8 Combo to use'], total: ['Requires 7 Combo to use'] }]);
    // A line of its own, past 20 quality too: the range stays the one to 20.
    expect(at('Metadata/Items/Gems/SkillGemLightningArrow', 19, 22)).toEqual(alone('44(0-40)% more chance to Shock', '44% more chance to Shock'));
    expect(at('Metadata/Items/Gems/SkillGemRollingSlam', 14, 23)).toEqual(alone('115(0-100)% increased Stun Threshold while using Skill', '115% increased Stun Threshold while using Skill'));
    expect(at('Metadata/Items/Gem/SkillGemOilGrenade', 18, 20)).toEqual(alone('20(0-20)% increased Cooldown Recovery Rate', '20% increased Cooldown Recovery Rate'));
    expect(at('Metadata/Items/Gems/SkillGemFlameblast', 12, 23)).toMatchObject([{ total: ['23% more Cast Speed'] }]);
    // Without quality only the advanced view shows it.
    const none = (key: string, level: number) => at(key, level, 0).map(({ bonus, own, total }) => [bonus, own, total]);

    expect(none('Metadata/Items/Gems/SkillGemAnimusSplinters', 21)).toEqual([[['0(0-20)% increased Cost Efficiency'], [], []]]);
    expect(none('Metadata/Items/Gems/SkillGemIceNova', 3)).toEqual([[['0(0-20)% more Damage with Hits against Enemies that are Chilled'], [], []]]);
    expect(none('Metadata/Items/Gems/SkillGemEarthshatter', 9)).toEqual([[['0(0-6)% more Damage with Hits for each Earthen Pillar'], [], []]]);
  });

  it('adds a bonus to every stat set its row names, to all of them where it names none, as the game does', () => {
    const at = (key: string, level: number, quality: number) =>
      qualityLines(built.scaling[key]!.qualityBonuses!, level, quality).map(({ set, bonus, total }) => [set, bonus.map(plainText).join(), total.map(plainText).join()]);

    // ApplyToStatSets [0, 1]: nothing under the third tab, Explosion.
    expect(at('Metadata/Items/Gem/SkillGemGasArrow', 18, 22)).toEqual([
      [0, '+0.4(0-0.4) metres to impact radius', 'Impact radius is 2.2 metres'],
      [1, '+0.4(0-0.4) metres to cloud radius', 'Cloud radius is 2.2 metres'],
    ]);
    // [1]: under Perfect Dash alone.
    expect(at('Metadata/Items/Gem/SkillGemGatheringStorm', 13, 0)).toEqual([[1, 'Skills have a 0(0-20)% longer Perfect Timing window', '']]);
    // [0, 1, 2], and none named: both tabs of Shield Charge.
    expect(at('Metadata/Items/Gems/SkillGemRollingSlam', 14, 23).map(([set]) => set)).toEqual([0, 1, 2]);
    expect(at('Metadata/Items/Gems/SkillGemShieldCharge', 21, 23)).toEqual([0, 1].map((set) => [
      set, 'Deals up to an additional +46(0-40)% more Damage, based on the distance travelled', 'Deals up to an additional +146% more Damage, based on the distance travelled',
    ]));
  });

  it('gives a skill gem 20 quality at most and a support none, from their templates', () => {
    expect(new Set(Object.values(built.gems).map((gem) => `${gem.type} ${gem.maxQuality}`))).toEqual(new Set(['active 20', 'meta 20', 'support 0']));
  });

  it('agrees with the lines written at 20 quality, for every skill at every level', () => {
    const skills = Object.values(built.scaling).flatMap((entry) => [entry, ...entry.grantedSkills]);
    const lost: string[] = [];

    for (const skill of skills) {
      for (const level of skill.levels) {
        // "+2(0-2)" without its value is the range of the line.
        const range = qualityLines(skill.qualityBonuses ?? [], level.level, 20).flatMap(({ bonus }) => bonus.map((line) => plainText(line).replace(/-?\d+(?:\.\d+)?(?=\(-?\d)/g, '')));

        // The lines of `qualityRange` are those of one set, the bonuses' of every set.
        lost.push(...level.qualityRange.filter((line) => !range.includes(line)).map((line) => `${skill.label}: ${line}`));
      }
    }

    expect([...new Set(lost)]).toEqual([]);
  });

  it('words a quality bonus through another set of the gem when the first does not describe it', () => {
    // As poe2db shows it in the Blades set. Arcane Parry's leech is worded only by the skill it grants, which PoB gives no
    // quality: it stays out.
    expect(built.scaling['Metadata/Items/Gems/SkillGemBladeVortex']?.qualityRange).toEqual(['+(0-2) Hits before disintegrating']);
    expect(built.scaling['Metadata/Items/Gem/SkillGemArcaneParry']?.qualityRange).toEqual([]);
  });

  it('gives skill gems their natural max level of 20, supports 1, and the gems of one fixed level that one', () => {
    const gems = Object.values(built.gems);

    expect(gems.filter((gem) => gem.kind === 'support').every((gem) => gem.maxLevel === 1)).toBe(true);
    expect(built.gems['Metadata/Items/Gems/SkillGemArc']?.maxLevel).toBe(20);
    // The one level of its progression, which is the one its skill has data for.
    expect(Object.fromEntries(Object.entries(built.gems).flatMap(([key, gem]) => (gem.minLevel === undefined ? [] : [[key, gem.maxLevel]])))).toEqual(FIXED_LEVELS);
    expect(built.scaling['Metadata/Items/Gem/SkillGemPinnacleOfPower']?.levels.map(({ level }) => level)).toEqual([20]);
  });

  it('gives costs by resource and the quality bonus as a range, as Path of Building shows them', () => {
    const arc = built.scaling['Metadata/Items/Gems/SkillGemArc']!;

    expect(arc.levels.find((level) => level.level === 20)?.costs).toEqual([{ resource: 'Mana', amount: 81, text: '81 Mana' }]);
    expect(arc.qualityRange).toEqual(['Chains +(0-2) times']);
    expect(built.scaling['Metadata/Items/Gems/SkillGemVolcano']?.levels[0]?.costs.map((cost) => cost.resource)).toEqual(['Mana', 'ManaPerMinute']);
    expect(built.scaling['Metadata/Items/Gems/SupportGemAcceleration']?.levels[0]?.costMultiplier).toBe(120);
  });

  it("renders a skill's stats over its level range as Path of Building does", () => {
    const range = built.scaling['Metadata/Items/Gems/SkillGemArc']?.range;

    expect(range).toMatchObject({ from: 1, to: 20 });
    expect(range?.stats[0]).toMatch(/^Deals \(\d+-\d+\) to \(\d+-\d+\) Lightning Damage$/);
  });
});
