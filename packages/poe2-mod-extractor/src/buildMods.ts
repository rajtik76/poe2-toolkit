/**
 * Builds item-mod data from GGPK tables, keyed by `Mods.Id`. Rolls are `(stat id, [min, max])` ranges; the min and max
 * passes are rendered via the stat-description engine and merged into one ranged line ("+(9-16) to Armour").
 * `spawnWeights` use the `Tags.Id` vocabulary of `item-extractor`'s item `tags`, so the datasets join on tags.
 */

import { buildStatIndex, gemSkills, isNamedStat, isPassiveStat, modDomainName, pickStatDescriptions, renderRange, shownRange, shownUnits, statOrder } from '@poe2-toolkit/ggpk';
import type { GemSkill, GgpkSource, StatDescriptions, StatIndex, ValueUnit } from '@poe2-toolkit/ggpk';

import { buildValueNames } from './valueNames.js';

/** Which mods of its item a roll raises: see {@link ModRoll.raises}. */
export interface ModRaise {
  /** It raises a mod with any of these tags ({@link Mod.tagIds}); every mod where there are none. */
  tags: string[];
  /** Whether it raises the item's implicits. */
  implicits: boolean;
  /** Whether it raises the item's explicits. */
  explicits: boolean;
  /** Only the prefixes or only the suffixes. Only there where it is so. */
  generationType?: 'Prefix' | 'Suffix';
}

export interface ModRoll {
  stat: string;
  /** The raw stat value at the low end, as the table holds it: what an item's mod values and `renderBlock` take. */
  min: number;
  max: number;
  /**
   * The low end as the mod's line shows it, the description's handlers applied: 7 for a leech roll the table holds as
   * 700, 10 for a "reduced" roll of -10. With {@link ModRoll.displayMax} it is the `(low-high)` of {@link Mod.stats},
   * low to high as the line writes it, a negative roll's too: -20 to -10 is 10 to 20, so this end may be
   * {@link ModRoll.max}'s. `null` where no line shows that end.
   */
  displayMin: number | null;
  /** The high end as the mod's line shows it: see {@link ModRoll.displayMin}. */
  displayMax: number | null;
  /**
   * How the mod's line writes the raw value, {@link ModRoll.displayMin} out of `min`: divided by `divisor`, rounded to
   * `decimals` where it has them. Not there where it writes the raw value itself, or no number; `null` where its rule is no
   * unit, and the line has to be rendered to know.
   */
  unit?: ValueUnit | null;
  /**
   * `false` where the game never scales the value (`Stats.IsScalable`): the quality of a ring raises no such roll. Only
   * there: a roll without it scales.
   */
  scalable?: false;
  /**
   * `false` where the game's description file has no line for the stat (a jewel's `local_jewel_effect_base_radius`): it
   * writes nothing on an item, whatever its value. Only there: tells such a stat from one that a set of descriptions
   * lacks because it is of another patch.
   */
  described?: false;
  /**
   * `true` where the value is a passive's skill id (From Nothing's keystone, an instilled notable). The mod's own range is 0
   * to 0, which names none: the game picks the passive for each item.
   */
  passive?: true;
  /**
   * `true` where the value stands for another name the line writes in its place (Mageblood's legacy, a Flesh Crucible's
   * keystone, the skill of a Prism of Belief): a number of something, no amount. Only there; a passive's is `passive`.
   */
  named?: true;
  /**
   * The other mods of the same item whose values it raises, by its own value in percent ("(20-30)% increased Explicit
   * Resistance Modifier magnitudes"), from `ModEffectStats`. Only there on such a roll.
   */
  raises?: ModRaise;
}

/** The first `spawnWeights` entry whose tag the item carries decides: weight 0 blocks it. `default` matches every item. Order matters, so this is a list. */
export interface ModSpawnWeight {
  tag: string;
  weight: number;
}

export interface Mod {
  /** The game's number of the record, `Mods.HASH32`, for information: nothing is keyed or linked by it, the id is the identifier. */
  hash: number;
  /** From `Mods.Name`; `null` for implicit, unique and many generated mods. */
  name: string | null;
  /**
   * From `ModDomains`. The rollable equipment affix pool is `Item`. A domain dat-schema leaves unnamed is its number:
   * `"6"` (a waystone's mods), `"8"` (a relic's).
   */
  domain: string;
  /**
   * `Mods.Domain`, the number {@link Mod.domain} names; `null` where the row has none. What `canRoll` matches with
   * item-extractor's `modDomainId`, named or not.
   */
  domainId: number | null;
  generationType: string;
  group: string | null;
  /**
   * 1-based tier in the affix ladder by ascending {@link Mod.level} (tier 1 = lowest level), matching the id suffix.
   * `null` without a group. Scoped to `(group, domain, generationType)`, so an 8-tier prefix ranks 1..8 despite
   * the fixed unique rolls sharing its `ModType`.
   */
  tier: number | null;
  level: number;
  /**
   * The lowest item level the mod goes on an item at: `Mods.SpawnLevel_Override` where the row has one, else
   * {@link Mod.level}. A weapon's, an armour's or a jewellery's abyss mod is level 65 and goes on from item level 1; the
   * two lowest deflection affixes are levels 1 and 16 and roll from 30.
   */
  spawnLevel: number;
  stats: string[];
  /**
   * {@link Mod.stats} as the game writes them, keyword links kept (`+(9-16) to [Armour]`), for a tooltip that underlines
   * the word and opens its popup. One entry per line of `stats`.
   */
  statsMarkup: string[];
  /**
   * Which passives in a jewel's radius the mod gives its stats to (`Mods.RadiusJewelType`): a Time-Lost jewel's and Against
   * the Darkness's. {@link Mod.stats} has the stat's own line ("(2-3)% increased Warcry Speed"); the item shows it in the
   * game's sentence for the kind, "Small Passive Skills in Radius also grant (2-3)% increased Warcry Speed"
   * (`ClientStrings` `ModStatJewelAddToSmall`, `ModStatJewelAddToNotable`). Absent on every other mod.
   */
  radiusPassives?: RadiusPassives;
  /**
   * On a modifier of Fists of Stone (`HandWraps...`), which the gloves of a Martial Artist with Way of the Stonefist turn
   * into while worn: the id of the ordinary modifier it takes the place of, `IncreasedLife1` for `HandWrapsIncreasedLife1`.
   * `null` for one without (the base's implicits, eight of uniques). No table links the two, their ids do. Absent on every
   * other mod.
   */
  transformedFrom?: string | null;
  /** Structured rolls backing {@link Mod.stats}; a two-stat line (added damage) yields two. */
  rolls: ModRoll[];
  /** From `ModFamily.Id`. Mods sharing a family cannot both roll on one item (e.g. flat and hybrid life). */
  families: string[];
  /** From `SpawnWeight_Tags` / `SpawnWeight_Values`, in order. See {@link ModSpawnWeight}. */
  spawnWeights: ModSpawnWeight[];
  /**
   * The mod's tags as the game shows them beside it ("Life", "Elemental", "Fire", "Attack"): `Mods.ImplicitTags` to
   * `Tags.DisplayString`, in the table's order. A tag without a display string (`elemental_damage`, `fire_resistance`)
   * is the game's own and is left out, as the game shows none for it.
   */
  tags: string[];
  /**
   * All of the mod's tags by `Tags.Id`, the ones {@link Mod.tags} leaves out too (`defences`): what item-extractor's
   * quality types name the mods they raise by.
   */
  tagIds: string[];
  /**
   * Whether the mod is of the desecrated pool: `Mods.Domain` 28, which dat-schema's list (shared with PoE1) names
   * `Unveiled`. Never rolled naturally: desecration (an Abyssal bone) rolls its prefixes and suffixes on equipment,
   * jewels and waystones, gated by their spawn weights like any affix, and the abyss unique jewels roll its mods of
   * generation type `Unique`.
   */
  desecrated: boolean;
  /**
   * On a Bloodforged mod ("of Blood"): `Mods.Domain` 30, which dat-schema's list names `Sentinel`. Never rolled naturally:
   * a Bloodmark becomes one when its item is reforged, always fractured, one on an item, where its spawn weights let it.
   */
  bloodforged?: true;
  /**
   * The item classes (`ItemClasses.Id`) an essence can put this mod on: `EssenceMods` through
   * `EssenceTargetItemCategories`. Absent when no essence grants it. A mod with this list and no positive spawn weight
   * comes only from an essence; one with both also rolls naturally (an essence's outcome tiers).
   */
  essenceItemClasses?: string[];
  /**
   * The jewels a Liquid Emotion can put this mod on, by the ids of their bases (item-extractor's keys):
   * `LiquidEmotionOutcomes`. Absent when none gives it. A mod with this list and no positive spawn weight comes only
   * from an emotion; one with both also rolls naturally.
   */
  liquidEmotionBases?: string[];
  /**
   * The skills the mod grants (`ModGrantedSkills`), each as an item's tooltip names it on a "Grants Skill" line: its gem
   * by gem-extractor's key, its name, icon and levels (ggpk's `GemSkill`). A unique's mod among them (Herald of Ash,
   * Cast on Block), most of which write no line of their own. Absent when the mod grants none.
   */
  grantedSkills?: GemSkill[];
}

/** The small passives in a jewel's radius, or the notable ones. */
export type RadiusPassives = 'small' | 'notable';

export type ModData = Record<string, Mod>;


const STAT_DESCRIPTIONS_PATH = 'data/statdescriptions/stat_descriptions.csd';

const STAT_SLOTS = 6;

/** `Mods.RadiusJewelType` by its value: 3, on every other mod, is none. */
const RADIUS_PASSIVES: Readonly<Record<number, RadiusPassives>> = { 1: 'small', 2: 'notable' };

/**
 * `ModEffectStats.Multiplier` by its value, a `Mods.GenerationType` in spite of its name: 1 on the stat that raises the
 * prefixes, 2 on the one that raises the suffixes, 35 on every other, which asks for neither.
 */
const RAISED_GENERATION_TYPES: Readonly<Record<number, { generationType?: 'Prefix' | 'Suffix' }>> = {
  1: { generationType: 'Prefix' },
  2: { generationType: 'Suffix' },
  35: {},
};

/** `Mods.Domain` of the desecrated mods (dat-schema's `Unveiled`). */
const DESECRATED_DOMAIN = 28;

/** `Mods.Domain` of the Bloodforged mods (dat-schema's `Sentinel`). */
const BLOODFORGED_DOMAIN = 30;

/**
 * The schema's `ModGenerationType` enum by its value less 1, as its names stood when this list was made. The names it has
 * since given 33 and 37 are left out: they are PoE1's (33, `AZMERI_EMPOWERED_MONSTER`, holds a waystone's Delirium mods).
 */
export const MOD_GENERATION_TYPES = [
  'Prefix', 'Suffix', 'Unique', 'Nemesis', 'Corrupted', 'Bloodlines', 'Torment', 'Tempest', 'Talisman',
  'Enchantment', 'Essence', null, 'Bestiary', 'Delve Area', 'Synthesis A', 'Synthesis Globals',
  'Synthesis Bonus', 'Blight', 'Blight Tower', 'Monster Affliction', 'Flask Enchantment Enkindling',
  'Flask Enchantment Instilling', 'Expedition Logbook', 'Scourge Upside', 'Scourge Downside', 'Scourge Map',
  null, 'Exarch Implicit', 'Eater Implicit', null, 'Weapon Tree', 'Weapon Tree Recombined', null,
  'Necropolis Haunted', 'Necropolis Devoted', 'Memory Altar',
] as const;

/** `StatN` indexes `Stats`; `StatNValue` is its `[min, max]` roll. `Domain`/`GenerationType` are 1-based enum indices. */
interface ModRow {
  Id?: string;
  HASH32?: number;
  Name?: string;
  Domain?: number | null;
  GenerationType?: number | null;
  ModType?: number | null;
  Families?: number[];
  Level?: number;
  /** 0 for none. */
  SpawnLevel_Override?: number;
  SpawnWeight_Tags?: number[];
  SpawnWeight_Values?: number[];
  Stat1?: number | null;
  Stat1Value?: [number, number];
  Stat2?: number | null;
  Stat2Value?: [number, number];
  Stat3?: number | null;
  Stat3Value?: [number, number];
  Stat4?: number | null;
  Stat4Value?: [number, number];
  Stat5?: number | null;
  Stat5Value?: [number, number];
  Stat6?: number | null;
  Stat6Value?: [number, number];
  ImplicitTags?: number[];
  RadiusJewelType?: number;
}

interface ModTypeRow { Name?: string }
interface ModFamilyRow { Id?: string }
interface StatRow { Id?: string; IsScalable?: boolean }
interface TagRow { Id?: string; DisplayString?: string }
/** `Stat` indexes `Stats`, `Tags` `Tags`. `Multiplier` is dat-schema's name; see {@link RAISED_GENERATION_TYPES} for what it holds. */
interface ModEffectStatRow { Stat: number; Tags: number[]; ApplyToImplicit: boolean; ApplyToExplicit: boolean; Multiplier?: number }
interface ItemClassRow { Id?: string }
/** `TargetItemCategory` indexes `EssenceTargetItemCategories`; `Mod` and `OutcomeMods` index `Mods`. */
interface EssenceModRow { TargetItemCategory?: number | null; Mod?: number | null; OutcomeMods?: number[] }
interface EssenceTargetItemCategoryRow { ItemClasses?: number[] }
/** One emotion: the prefix and the suffix it puts on each jewel, as `Mods` rows, a Time-Lost one's where `RadiusJewel` is 1. */
interface LiquidEmotionOutcomeRow {
  RadiusJewel?: number;
  RubyPrefix?: number | null;
  RubySuffix?: number | null;
  EmeraldPrefix?: number | null;
  EmeraldSuffix?: number | null;
  SapphirePrefix?: number | null;
  SapphireSuffix?: number | null;
  DiamondPrefix?: number | null;
  DiamondSuffix?: number | null;
}
/** `Mod` indexes `Mods`, `Skill` `SkillGems`. */
interface ModGrantedSkillRow { Mod?: number | null; Skill?: number | null }

/** A value of an enumeration as its name, one without a name as its number, none as "Unknown". */
function nameOr(name: string | null | undefined, value: number | null | undefined): string {
  return name ?? (value == null ? 'Unknown' : String(value));
}

async function readCsd(source: GgpkSource, path: string): Promise<string> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`stat descriptions not found: ${path}`);
  }

  return Buffer.from(bytes).toString('utf16le');
}

/** One parse of the description file per source: {@link buildMods} and {@link buildModDescriptions} share it. */
const statIndexes = new WeakMap<GgpkSource, Promise<StatIndex>>();

function statIndexOfSource(source: GgpkSource): Promise<StatIndex> {
  const known = statIndexes.get(source);

  if (known) {
    return known;
  }

  const index = readCsd(source, STAT_DESCRIPTIONS_PATH).then(buildStatIndex);

  // A failed read is not kept: the next call reads again.
  index.catch(() => statIndexes.delete(source));
  statIndexes.set(source, index);

  return index;
}

/** A mod's roll as the table holds it, before its line is known. */
type RawRoll = Omit<ModRoll, 'displayMin' | 'displayMax' | 'unit'>;

/**
 * What each stat that raises an item's mods raises, by its row in `Stats`.
 *
 * @throws when the table was decoded without its `Multiplier`, or holds a value of it that is not known: a stat of the
 * prefixes would read as one of every mod.
 */
function readRaises(rows: ModEffectStatRow[], Tags: TagRow[]): Map<number, ModRaise> {
  const raises = new Map<number, ModRaise>();

  for (const row of rows) {
    // The two stats that only keep attack or caster mods off an item.
    if (!row.ApplyToImplicit && !row.ApplyToExplicit) {
      continue;
    }

    if (row.Multiplier === undefined) {
      throw new Error('ModEffectStats has no Multiplier column: decode the tables again with the GGPK_COLUMNS of this version');
    }

    const only = RAISED_GENERATION_TYPES[row.Multiplier];

    if (only === undefined) {
      throw new Error(`ModEffectStats has a Multiplier of ${row.Multiplier}, which is not known`);
    }

    // Every key of a row points at a row of its table.
    raises.set(row.Stat, { tags: row.Tags.map((index) => Tags[index]!.Id!), implicits: row.ApplyToImplicit, explicits: row.ApplyToExplicit, ...only });
  }

  return raises;
}

function readRolls(mod: ModRow, Stats: StatRow[], raises: ReadonlyMap<number, ModRaise>): RawRoll[] {
  const rolls: RawRoll[] = [];

  for (let slot = 1; slot <= STAT_SLOTS; slot += 1) {
    // Stat1..Stat6 are declared fields on `ModRow`, so the cast can't accept a typo'd column.
    const statIndex = mod[`Stat${slot}` as keyof ModRow] as number | null | undefined;

    if (statIndex == null) {
      continue;
    }

    const stat = Stats[statIndex]?.Id;
    const value = mod[`Stat${slot}Value` as keyof ModRow] as [number, number] | undefined;

    if (typeof stat !== 'string' || !value) {
      continue;
    }

    const raise = raises.get(statIndex);

    rolls.push({
      stat,
      min: value[0],
      max: value[1],
      ...(Stats[statIndex]!.IsScalable === false && { scalable: false }),
      ...(raise !== undefined && { raises: raise }),
    });
  }

  return rolls;
}

function renderStats(statIndex: StatIndex, rolls: RawRoll[], markup: boolean): string[] {
  if (rolls.length === 0) {
    return [];
  }

  return renderRange(
    statIndex,
    rolls.map((roll) => roll.stat),
    rolls.map((roll) => roll.min),
    rolls.map((roll) => roll.max),
    { markup },
  ).lines;
}

/** Each roll with its ends as its line shows them. */
function withDisplay(statIndex: StatIndex, rolls: RawRoll[]): ModRoll[] {
  const shown = shownRange(
    statIndex,
    rolls.map((roll) => roll.stat),
    rolls.map((roll) => roll.min),
    rolls.map((roll) => roll.max),
  );

  const units = shownUnits(
    statIndex,
    rolls.map((roll) => roll.stat),
    rolls.map((roll) => roll.min),
    rolls.map((roll) => roll.max),
  );

  // `shownRange` and `shownUnits` are parallel to the rolls.
  return rolls.map((roll, i) => ({
    ...roll,
    displayMin: shown[i]!.min,
    displayMax: shown[i]!.max,
    ...(units[i] !== undefined && { unit: units[i] }),
    ...(statOrder(statIndex, roll.stat) === null && { described: false as const }),
    ...(isPassiveStat(statIndex, roll.stat) ? { passive: true as const } : isNamedStat(statIndex, roll.stat) && { named: true as const }),
  }));
}

/**
 * The item classes each essence-granted mod goes on, by mod row: every `EssenceMods` row names the mod it gives, or the
 * mods it gives one of (`OutcomeMods`), for the item classes of its target category. Each class once, in the tables'
 * order. Its `DisplayMod` is not read: the line the essence's own tooltip shows ("EssenceDisplayAttributes1"), never
 * put on an item.
 */
function readEssenceItemClasses(
  EssenceMods: EssenceModRow[],
  Categories: EssenceTargetItemCategoryRow[],
  ItemClasses: ItemClassRow[],
): Map<number, string[]> {
  const classesByMod = new Map<number, Set<string>>();

  for (const row of EssenceMods) {
    const classes = (row.TargetItemCategory != null ? Categories[row.TargetItemCategory]?.ItemClasses ?? [] : [])
      .map((index) => ItemClasses[index]?.Id)
      .filter((id): id is string => typeof id === 'string');

    for (const mod of [row.Mod, ...(row.OutcomeMods ?? [])]) {
      if (mod == null) {
        continue;
      }

      const set = classesByMod.get(mod) ?? new Set<string>();

      classes.forEach((id) => set.add(id));
      classesByMod.set(mod, set);
    }
  }

  return new Map([...classesByMod].map(([mod, set]) => [mod, [...set]]));
}

/** What the id of a modifier of Fists of Stone has before the ordinary one's. */
const TRANSFORMED = 'HandWraps';

/** An id without the underscores some end with, which the id of the modifier's transformed twin lacks. */
const bareId = (id: string): string => id.replace(/_+$/, '');

/** The ordinary modifier each one of Fists of Stone takes the place of, by its id; `null` for one without. */
function readTransformed(Mods: readonly ModRow[]): Map<string, string | null> {
  const ids = Mods.flatMap(({ Id }) => (typeof Id === 'string' ? [Id] : []));
  const ordinary = new Map(ids.map((id) => [bareId(id), id]));

  return new Map(ids.filter((id) => id.startsWith(TRANSFORMED)).map((id) => [id, ordinary.get(bareId(id.slice(TRANSFORMED.length))) ?? null]));
}

/**
 * The jewel each column of `LiquidEmotionOutcomes` is of, a basic one's base and a radius jewel's ("Augments a Rare
 * Time-Lost Jewel"), by id. The table names them in its columns alone.
 */
const EMOTION_JEWELS = {
  Ruby: ['Metadata/Items/Jewels/JewelStr', 'Metadata/Items/Jewels/JewelRadiusStr'],
  Emerald: ['Metadata/Items/Jewels/JewelDex', 'Metadata/Items/Jewels/JewelRadiusDex'],
  Sapphire: ['Metadata/Items/Jewels/JewelInt', 'Metadata/Items/Jewels/JewelRadiusInt'],
  Diamond: ['Metadata/Items/Jewels/JewelDiamond', 'Metadata/Items/Jewels/JewelRadiusDiamond'],
} as const;

/** The jewels each mod a Liquid Emotion gives goes on, by mod row: the bases' ids, each once, in the table's order. */
function readLiquidEmotionBases(rows: LiquidEmotionOutcomeRow[]): Map<number, string[]> {
  const basesByMod = new Map<number, string[]>();

  for (const row of rows) {
    const outcomes = [
      ['Ruby', row.RubyPrefix, row.RubySuffix],
      ['Emerald', row.EmeraldPrefix, row.EmeraldSuffix],
      ['Sapphire', row.SapphirePrefix, row.SapphireSuffix],
      ['Diamond', row.DiamondPrefix, row.DiamondSuffix],
    ] as const;

    for (const [jewel, ...mods] of outcomes) {
      const base = EMOTION_JEWELS[jewel][row.RadiusJewel === 1 ? 1 : 0];

      for (const mod of mods) {
        if (mod != null) {
          basesByMod.set(mod, [...new Set([...(basesByMod.get(mod) ?? []), base])]);
        }
      }
    }
  }

  return basesByMod;
}

/** The skills each mod grants, by mod row, in the table's order; a gem without a skill to show is left out. */
async function readGrantedSkills(source: GgpkSource): Promise<Map<number, GemSkill[]>> {
  const rows = (await source.table('ModGrantedSkills')) as ModGrantedSkillRow[];
  const skillOf = await gemSkills(source);
  const skills = new Map<number, GemSkill[]>();

  for (const { Mod, Skill } of rows) {
    const skill = Skill == null ? null : skillOf(Skill);

    if (Mod != null && skill !== null) {
      skills.set(Mod, [...(skills.get(Mod) ?? []), skill]);
    }
  }

  return skills;
}

function readSpawnWeights(mod: ModRow, Tags: TagRow[]): ModSpawnWeight[] {
  const tags = mod.SpawnWeight_Tags ?? [];
  const values = mod.SpawnWeight_Values ?? [];
  const weights: ModSpawnWeight[] = [];

  tags.forEach((tagIndex, i) => {
    const tag = Tags[tagIndex]?.Id;

    if (typeof tag === 'string') {
      weights.push({ tag, weight: values[i] ?? 0 });
    }
  });

  return weights;
}

/** The ids of the mod's implicit tags, each once. */
function readTagIds(mod: ModRow, Tags: TagRow[]): string[] {
  return [...new Set((mod.ImplicitTags ?? []).map((index) => Tags[index]?.Id).filter((id): id is string => typeof id === 'string'))];
}

/** The display strings of the mod's implicit tags, each once, those without one left out. */
function readTags(mod: ModRow, Tags: TagRow[]): string[] {
  const names = (mod.ImplicitTags ?? []).map((index) => Tags[index]?.DisplayString).filter((name): name is string => typeof name === 'string' && name !== '');

  return [...new Set(names)];
}

/**
 * 1-based tier by ascending level (ties by id). Scoped to `(group, domain, generationType)`, not the group alone:
 * one `ModType` also holds fixed unique rolls beside the 8 item prefixes, which would inflate the tiers.
 */
function computeTiers(mods: ModRow[]): Map<string, number> {
  const byGroup = new Map<string, { id: string; level: number }[]>();

  for (const mod of mods) {
    if (mod.ModType == null || typeof mod.Id !== 'string') {
      continue;
    }

    const key = `${mod.ModType}|${mod.Domain ?? ''}|${mod.GenerationType ?? ''}`;
    const list = byGroup.get(key) ?? [];
    list.push({ id: mod.Id, level: mod.Level ?? 0 });
    byGroup.set(key, list);
  }

  const tierById = new Map<string, number>();

  for (const list of byGroup.values()) {
    list.sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
    list.forEach((entry, i) => tierById.set(entry.id, i + 1));
  }

  return tierById;
}

/** Tables decoded before the column was read lack it in every row: read on, such mods would go on at the wrong item level. */
function assertSpawnLevels(Mods: ModRow[]): void {
  if (Mods.length > 0 && Mods.every((mod) => mod.SpawnLevel_Override === undefined)) {
    throw new Error('Mods has no SpawnLevel_Override column: decode the tables again with the GGPK_COLUMNS of this version');
  }
}

/** Without the column a Time-Lost jewel's mods would read as the character's own. */
function assertRadiusPassives(Mods: ModRow[]): void {
  if (Mods.length > 0 && Mods.every((mod) => mod.RadiusJewelType === undefined)) {
    throw new Error('Mods has no RadiusJewelType column: decode the tables again with the GGPK_COLUMNS of this version');
  }
}

/** Without the column every value would read as one the game scales. */
function assertScalable(Stats: StatRow[]): void {
  if (Stats.length > 0 && Stats.every((stat) => stat.IsScalable === undefined)) {
    throw new Error('Stats has no IsScalable column: decode the tables again with the GGPK_COLUMNS of this version');
  }
}

export async function buildMods(source: GgpkSource): Promise<ModData> {
  const Mods = (await source.table('Mods')) as ModRow[];

  assertSpawnLevels(Mods);
  assertRadiusPassives(Mods);

  const ModType = (await source.table('ModType')) as ModTypeRow[];
  const ModFamily = (await source.table('ModFamily')) as ModFamilyRow[];
  const Stats = (await source.table('Stats')) as StatRow[];
  const Tags = (await source.table('Tags')) as TagRow[];

  assertScalable(Stats);

  const raises = readRaises((await source.table('ModEffectStats')) as unknown as ModEffectStatRow[], Tags);
  const essenceItemClasses = readEssenceItemClasses(
    (await source.table('EssenceMods')) as EssenceModRow[],
    (await source.table('EssenceTargetItemCategories')) as EssenceTargetItemCategoryRow[],
    (await source.table('ItemClasses')) as ItemClassRow[],
  );
  const liquidEmotionBases = readLiquidEmotionBases((await source.table('LiquidEmotionOutcomes')) as LiquidEmotionOutcomeRow[]);
  const grantedSkills = await readGrantedSkills(source);
  const transformed = readTransformed(Mods);

  const statIndex = await statIndexOfSource(source);
  const tierById = computeTiers(Mods);

  const mods: ModData = {};

  for (const [row, mod] of Mods.entries()) {
    const id = mod.Id;

    if (typeof id !== 'string' || id === '' || mods[id]) {
      continue;
    }

    const rolls = readRolls(mod, Stats, raises);
    const group = mod.ModType != null ? ModType[mod.ModType]?.Name ?? null : null;
    const essence = essenceItemClasses.get(row);
    const emotion = liquidEmotionBases.get(row);
    const granted = grantedSkills.get(row);
    const transformedFrom = transformed.get(id);
    const radiusPassives = RADIUS_PASSIVES[mod.RadiusJewelType ?? 0];

    mods[id] = {
      // Every row of the table has its number.
      hash: mod.HASH32!,
      name: mod.Name && mod.Name !== '' ? mod.Name : null,
      domain: nameOr(modDomainName(mod.Domain), mod.Domain),
      domainId: mod.Domain ?? null,
      generationType: nameOr(MOD_GENERATION_TYPES[(mod.GenerationType ?? 0) - 1], mod.GenerationType),
      group,
      // Tier is a position in the group ladder, only meaningful with a group.
      tier: group != null ? tierById.get(id)! : null,
      level: mod.Level ?? 0,
      spawnLevel: mod.SpawnLevel_Override || (mod.Level ?? 0),
      stats: renderStats(statIndex, rolls, false),
      statsMarkup: renderStats(statIndex, rolls, true),
      ...(radiusPassives !== undefined && { radiusPassives }),
      ...(transformedFrom !== undefined && { transformedFrom }),
      rolls: withDisplay(statIndex, rolls),
      families: (mod.Families ?? [])
        .map((index) => ModFamily[index]?.Id)
        .filter((familyId): familyId is string => typeof familyId === 'string'),
      spawnWeights: readSpawnWeights(mod, Tags),
      tags: readTags(mod, Tags),
      tagIds: readTagIds(mod, Tags),
      desecrated: mod.Domain === DESECRATED_DOMAIN,
      ...(mod.Domain === BLOODFORGED_DOMAIN && { bloodforged: true as const }),
      ...(essence !== undefined && { essenceItemClasses: essence }),
      ...(emotion !== undefined && { liquidEmotionBases: emotion }),
      ...(granted !== undefined && { grantedSkills: granted }),
    };
  }

  return mods;
}

/**
 * The blocks of `stat_descriptions.csd` that render the stats of the mods' rolls, as `@poe2-toolkit/ggpk`'s
 * `pickStatDescriptions` gives them: `statIndexOf` from `@poe2-toolkit/stat-descriptions` makes an index of them,
 * and `renderBlock` through it renders a mod at the values it rolled. With the names of the values its lines look up
 * (`names`): "Legacy of Jade" for 7.
 */
export async function buildModDescriptions(source: GgpkSource, mods: ModData): Promise<StatDescriptions> {
  const stats = new Set(Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat)));

  // The names come with the blocks alone: `buildMods` writes a mod's whole range, which has none.
  return pickStatDescriptions({ ...(await statIndexOfSource(source)), names: await buildValueNames(source) }, stats);
}
