/**
 * Builds item data from GGPK tables, keyed by display name. Bases come from `BaseItemTypes`, uniques from
 * `UniqueStashLayout`. PoE's .dat has no unique->base-type link, so a unique carries its stash `category`
 * (e.g. `Body Armour`) instead of a base type. Icons stay raw DDS paths (decoded by {@link buildItemIcons}).
 */

import { itemClassFlag, mapConcurrent, modDomainName } from '@poe2-toolkit/ggpk';
import type { GgpkSource, ItemClassFlag } from '@poe2-toolkit/ggpk';

import { buildFlasks } from './buildFlasks.js';
import type { ItemFlask } from './buildFlasks.js';
import { buildGrantedSkills } from './buildGrantedSkills.js';
import type { ItemGrantedSkill } from './buildGrantedSkills.js';
import { loadItemTemplate } from './itemTemplates.js';
import type { ItemRarity, ItemTemplate, ItemTemplateFile } from './itemTemplates.js';

export interface ItemReq {
  str: number;
  dex: number;
  int: number;
}

export interface ItemArmour {
  armour: number;
  evasion: number;
  energyShield: number;
  ward: number;
  block: number;
}

export interface ItemWeapon {
  damageMin: number;
  damageMax: number;
  critical: number;
  attackTime: number;
  rangeMax: number;
  reloadTime: number;
}

/**
 * Whether the unique stash tab shows a unique's slot while it is empty, in Standard and in the challenge league
 * (`UniqueStashLayout.ShowIfEmptyStandard`, `ShowIfEmptyChallengeLeague`). What a hidden slot says of the unique the
 * data does not tell.
 */
export interface ItemShowIfEmpty {
  standard: boolean;
  league: boolean;
}

/** The people a unique is of (`Origin`): `Ezomyte`, `Vaal`, `Kalguuran`, and Seven-League Step's own. */
export interface ItemOrigin {
  id: string;
  /** How its class is written with it, the class at `{0}`: `Ezomyte {0}`, and `Socketless {0}` for `Seven-League`. */
  format: string;
}

/** One art variant of a unique: a row of `UniqueStashLayout` (Grand Spectrum's Ruby, Emerald and Sapphire). */
export interface ItemVariant {
  /** The variant's art (`ItemVisualIdentity.DDSFile`); `null` where the row has none. */
  icon: string | null;
  showIfEmpty: ItemShowIfEmpty;
}

/**
 * One of the rows a base's name is given to, as a base of its own: Shrine Sceptre is three bases that grant Purity of
 * Fire, of Ice and of Lightning, and a fourth only a unique is on (Impurity); Shrouded Mail three with other implicits.
 */
export type ItemBaseVariant = Omit<Item, 'baseVariants'> & {
  /** The row's id, the last segment of `BaseItemTypes.Id` (`FourSceptre6b`): what an item names its row by. */
  id: string;
  /**
   * Only a unique is on it: its id names it a unique's (`FourSceptreUnique1`), the rule Path of Building hides such a
   * base by, as no table says so.
   */
  uniqueOnly: boolean;
};

export interface Item {
  rarity: 'normal' | 'unique';
  /**
   * The base's whole id, `BaseItemTypes.Id` (`Metadata/Items/Armours/Shields/FourShieldStr9VerisiumUnique2`), as
   * gem-extractor's `itemId` of a gem: what other tools name the row by (Path of Building's "Base Type Id"). `null` on a
   * unique.
   */
  itemId: string | null;
  /**
   * The game's number of the record, `BaseItemTypes.HASH32`, for information: nothing is keyed or linked by it, the id is
   * the identifier. A unique's is its look's, `ItemVisualIdentity.HASH16`; `null` for one without a look.
   */
  hash: number | null;
  /**
   * A unique's name in the game's data, `Words.Text`, where its key is the name the game shows (`Words.Text2`): the same
   * for most, an older or inner one for a few (The Biting Gale's is `Kingsguard`, Safrin's Resolve's `Sekhema's Resolve
   * Fire`). It stays when the game renames a unique, so data keyed by it still maps. `null` on a base.
   */
  internalName: string | null;
  icon: string | null;
  itemClass: string | null;
  /**
   * The item class as the game's item tooltip names it, singular (`ItemClassCategories.Text` of the class): "Quarterstaff",
   * "One Hand Mace", "Body Armour". `null` on a unique and where the class has none.
   */
  classLabel: string | null;
  /** `classLabel` as the game writes it, keyword link kept (`[Mace|One Hand Mace]`); only when it carries one. */
  classLabelMarkup?: string;
  category: string | null;
  /**
   * The slot of a piece of gear, in the uniques' `category` vocabulary (`UniqueStashTypes.Id`, a flask's split into
   * `Life Flask` and `Mana Flask`): "Body Armour", "Ring", "Focii", "Sword", "Charm"; a limb's, which
   * the stash has none for, is its class's name: "Transcendent Arm", "Transcendent Leg". A base's comes from its item
   * class by {@link GEAR_CATEGORY_BY_CLASS}, as no table links the two; a unique's is its `category`. `null` for what is
   * not gear: currency, gems, quest items, maps, heist items.
   */
  gearCategory: string | null;
  twoHanded: boolean;
  /** Always `{ str: 0, dex: 0, int: 0 }` on a unique: read as *not populated*, not "no requirement". */
  req: ItemReq;
  armour: ItemArmour | null;
  weapon: ItemWeapon | null;
  /** Non-zero only on sceptre bases; `0` on a unique means *not populated*. */
  spirit: number;
  /** A flask's or a charm's recovery, duration, charges and a charm's effect; `null` on any other base and on a unique. */
  flask: ItemFlask | null;
  /** The skills the base grants (`ItemInherentSkills`): a sceptre's, a staff's, a wand's. Empty on any other and on a unique. */
  grantedSkills: ItemGrantedSkill[];
  /** `0` on a unique means *not populated*, real bases start at 1. */
  dropLevel: number;
  flavourText: string[] | null;
  /**
   * `ModDomains` name from `BaseItemTypes.ModDomain`; `null` for uniques and unnamed domains: a waystone's (6) and a
   * relic's (8) are unnamed. A mod only rolls on its own domain, so join to `mod-extractor` by
   * {@link Item.modDomainId} (`Mod.domainId`) FIRST, then {@link Item.tags}.
   */
  modDomain: string | null;
  /**
   * `BaseItemTypes.ModDomain`, the number {@link Item.modDomain} names, named or not: 6 on a waystone, whose mods
   * (`mod-extractor`'s `domainId` 6) have no name to match. `null` for uniques. What `canRoll` matches first.
   */
  modDomainId: number | null;
  /**
   * The tags mods roll by: the base's own (`BaseItemTypes.Tags`), its template chain's (`Base { tag }`, see
   * `./itemTemplates.ts`) and `default`, sorted. Empty on a unique, which has no base link.
   */
  tags: string[];
  /**
   * The most augment sockets the base rolls, from its template's `Sockets { socket_info }`: 2 on body armour and
   * two-hand weapons, 1 on other armour and weapons, 0 on jewellery. Jewellery that gains bonuses from socketed items as
   * though it was other gear (a Grasping Ring, as Gloves) has its one hidden socket: 1. The Artificer's Orb adds sockets
   * up to it. `null` on a unique, which has no base link.
   */
  maxSockets: number | null;
  /**
   * The most sockets an item of the base can have by every route the game has, never more than the cells it takes
   * (`width` x `height`): on a weapon (a wand, a staff, a sceptre too) or armour (a shield, a focus), `maxSockets`, one
   * more for an Exceptional base and one more from corruption, which ignores the limit; on any other base, `maxSockets`.
   * A unique's own mods can set more ("Has 3 Sockets"): item-core counts those. `null` on a unique.
   */
  socketCap: number | null;
  /**
   * The item class jewellery takes augments as, where it gains bonuses from socketed items as though it was other gear:
   * `Gloves` (Grasping Ring), `Helmet` (Corona Amulet), `Boots` (Stalking Belt), from its implicit's
   * `local_item_benefit_socketable_as_if_*` stat. An augment's slots apply to it as to that class (item-core's
   * `augmentSlots`). `null` on any other base and on a unique.
   */
  socketsAs: string | null;
  /**
   * The jewel sockets the base comes with: 1 on a Bejewelled base (Twilight Longsword, Ornate Longsword, Primordial
   * Blade, a row of Montante), whose implicit has `dummy_display_stat_bejewelled_base`. Such a base "has one or more
   * Jewel Sockets and cannot gain Augment Sockets" (`KeywordPopups` `Bejewelled`): its jewel socket takes the place of an
   * augment socket (`maxSockets` one fewer) and `socketCap` is `maxSockets`. No table holds the count: 1 is what the game
   * shows (items on trade, 1.0.0.5.3). `0` on any other base, `null` on a unique.
   */
  jewelSockets: number | null;
  /**
   * The most quality an item of the base can have by every route the game has: 30 on a weapon, an armour, a ring or an
   * amulet (the Vaal Infusers), 23 on a flask or a charm (a Vaal Orb's ±10%, up to 23%), else `maxQuality`. Mods that raise or set the
   * maximum come on top: item-core counts those. `null` on a unique.
   */
  qualityCap: number | null;
  /**
   * The slot the base goes in, its template's `Mods { inventory_type }`, as `Inventories` names the slot less its number:
   * `Weapon`, `Offhand`, `Helm`, `BodyArmour`, `Gloves`, `Boots`, `Belt`, `Amulet`, `Ring`, `Flask` (flasks and charms
   * alike). `null` for a base that goes in none, and on a unique.
   */
  inventoryType: string | null;
  /** The rarities the base can have, from its template's `Mods { enable_rarity, disable_rarity }`. `null` on a unique. */
  rarities: ItemRarity[] | null;
  /**
   * The most quality the base takes, its template's `Quality { max_quality }`. A ring, an amulet or a jewel, whose
   * template has none, takes the game's default 20: `AlternateQualityTypes` names its class (the Catalysts). `0` on any
   * other base without one (a belt). `null` on a unique.
   */
  maxQuality: number | null;
  /**
   * What the base's item class is, its `ItemClasses.ItemClassFlags` by the names of the schema's `ItemClassFlags` enum:
   * `WEAPON` (a martial weapon: a bow, a sword, a crossbow; no wand, staff or sceptre), `ONE_HAND`, `MELEE`, `OFF_HAND`,
   * `FLASK`, `ARMOUR`, `JEWELLERY`, `CURRENCY`. A rune's slot that names a flag (rune-extractor's `slotFlags`) applies to
   * the classes that have it. Empty for a class without flags, `null` on a unique.
   */
  classFlags: ItemClassFlag[] | null;
  /**
   * Whether an item of the base can be corrupted: its class's `ItemClasses.CanBeCorrupted`, and a tablet, whose class says
   * no though the Ancient Infuser corrupts it. `null` for a base without a class and on a unique.
   */
  canBeCorrupted: boolean | null;
  /**
   * Whether a corrupted item of the base can be corrupted once more, "Twice Corrupted": the classes the Architect's Orb
   * (gear, jewels) and Crystallised Corruption (skill gems) go on, by `Incursion2CorruptionCurrencies`. `null` as
   * `canBeCorrupted` is.
   */
  canBeTwiceCorrupted: boolean | null;
  /**
   * Whether a mod of an item of the base can be fractured: its class's `ItemClasses.CanBeFractured` (gear, jewels, flasks,
   * charms, waystones). `null` for a base without a class and on a unique.
   */
  canBeFractured: boolean | null;
  /**
   * Whether an item of the base is "Unmodifiable" (`BaseItemTypes.Unmodifiable`): Fists of Stone, which a Martial Artist's
   * gloves turn into. `null` on a unique.
   */
  unmodifiable: boolean | null;
  /**
   * How many of a unique jewel count on the passive tree (`UniqueJewelLimits`): Grand Spectrum's 3, From Nothing's 1.
   * `null` for a unique without a limit of its own and on a base. The timeless jewels have none here: they share one, "1
   * Historic", which their mod tells (`local_is_alternate_tree_jewel`).
   */
  limit: number | null;
  /**
   * Who made the unique (`UniqueOrigins`), which its tooltip names before its class: Adonia's Ego is an "Ezomyte Wand".
   * `null` for a unique of none and on a base.
   */
  origin: ItemOrigin | null;
  /** The base's size in inventory cells (`BaseItemTypes.Width`, `Height`). `null` on a unique. */
  width: number | null;
  height: number | null;
  /**
   * The base's implicit mods (`BaseItemTypes.Implicit_Mods`), as `Mods.Id`, the key of `@poe2-toolkit/mod-extractor`'s
   * data, in the game's order. Empty when the base has none, and on a unique, which has no base link.
   */
  implicits: string[];
  /**
   * Whether the unique stash tab shows the unique's slot while it is empty: its first variant's. `null` on a base.
   */
  showIfEmpty: ItemShowIfEmpty | null;
  /**
   * Every art variant of a unique, in the table's order: the first is {@link Item.icon}. One for most uniques; Grand
   * Spectrum has three, Grip of Kulemak five. `null` on a base.
   */
  variants: ItemVariant[] | null;
  /**
   * Every row of a gear base's name and item class, in the table's order, each a base of its own, where they are not all
   * the same (other implicits, skills, tags, defences or art): the first is the base itself. An item names its row by
   * {@link ItemBaseVariant.id}. Two-Stone Ring's three pairs of resistances, Shrine Sceptre's three Purities. `null` on
   * a base with one row, or rows all the same, on what is not gear, and on a unique.
   */
  baseVariants: ItemBaseVariant[] | null;
}

/** Bases are added first (first base per name wins); a unique overwrites only a skill gem base of its name. */
export type ItemData = Record<string, Item>;

/** How many template chains are read at once: they share most files, which the cache reads once. */
const TEMPLATE_CONCURRENCY = 8;

/** GGG marks unreleased content in the name: `[DNT]`, `[DNT-UNUSED]`, ... */
function isPlaceholder(name: string): boolean {
  return name.includes('[DNT');
}

/**
 * Skill gem classes (`Active Skill Gem`, `Support Skill Gem`, `Meta Skill Gem`). A gem is the gem extractor's item, so a
 * unique of the same name takes the name from it: in 1.0, Requiem, Briarpatch and Idle Hands are both.
 */
const SKILL_GEM_CLASS = /Skill Gem$/;

/**
 * The gear category of each item class that is gear, in `UniqueStashTypes.Id` vocabulary, so a base and a unique of
 * the same slot share it. No table links the two (PoE2's client has no `TradeMarketCategory`, and `UniqueStashTypes`
 * names no class), so this is a hand list, as exile2exile and Path of Building keep one. A class absent here is not gear.
 */
const GEAR_CATEGORY_BY_CLASS: Readonly<Record<string, string>> = {
  'Body Armour': 'Body Armour',
  Helmet: 'Helmet',
  Gloves: 'Gloves',
  Boots: 'Boots',
  Shield: 'Shield',
  TowerShield: 'Shield',
  CrestShield: 'Shield',
  Targe: 'Shield',
  Buckler: 'Shield',
  Focus: 'Focii',
  Quiver: 'Quiver',
  Amulet: 'Amulet',
  Ring: 'Ring',
  Belt: 'Belt',
  'One Hand Sword': 'Sword',
  // The stash files a two-handed unique under its one-handed category (Brain Rattler is a Mace; no unique is a
  // SwordTwoHand, MaceTwoHand or AxeTwoHand): a two-handed base takes it too, `twoHanded` telling them apart.
  'Two Hand Sword': 'Sword',
  'One Hand Axe': 'Axe',
  'Two Hand Axe': 'Axe',
  'One Hand Mace': 'Mace',
  'Two Hand Mace': 'Mace',
  Claw: 'Claw',
  Dagger: 'Dagger',
  Flail: 'Flail',
  Spear: 'Spear',
  Wand: 'Wand',
  Sceptre: 'Sceptre',
  Staff: 'Staff',
  Warstaff: 'Warstaff',
  Bow: 'Bow',
  Crossbow: 'Crossbow',
  Talisman: 'Talisman',
  TrapTool: 'Trap',
  LifeFlask: 'Life Flask',
  ManaFlask: 'Mana Flask',
  UtilityFlask: 'Charm',
  Jewel: 'Jewel',
  // The stash has no category of theirs and no unique is one: `ItemClasses.Name`.
  IncursionArm: 'Transcendent Arm',
  IncursionLeg: 'Transcendent Leg',
};

/** Every gear category: a unique's `category` among them is its gear category too, a flask not split as well. */
const GEAR_CATEGORIES = new Set([...Object.values(GEAR_CATEGORY_BY_CLASS), 'Flask']);

/**
 * The stash's two-handed categories, which no unique of 1.0 is filed under, to the one-handed one a two-handed base
 * takes: a unique filed there meets the bases of its slot all the same.
 */
const ONE_HANDED_CATEGORY: Readonly<Record<string, string>> = { SwordTwoHand: 'Sword', AxeTwoHand: 'Axe', MaceTwoHand: 'Mace' };

/** A unique's gear category: its stash category, a two-handed one as a two-handed base takes it; null if not gear. */
function uniqueGearCategory(category: string | null): string | null {
  const shown = category !== null && Object.hasOwn(ONE_HANDED_CATEGORY, category) ? ONE_HANDED_CATEGORY[category]! : category;

  return shown !== null && GEAR_CATEGORIES.has(shown) ? shown : null;
}

/** Stash categories that explicitly identify a two-handed unique. */
const TWO_HANDED_CATEGORIES = new Set([
  'SwordTwoHand', 'AxeTwoHand', 'MaceTwoHand', 'Bow', 'Crossbow', 'Staff', 'Warstaff', 'Talisman', 'Trap',
]);

const MIXED_HANDEDNESS_CATEGORIES = new Set(['Sword', 'Axe', 'Mace']);

/** The stash groups both hands together for these categories, but the drop model's folder specifies handedness. */
function isTwoHandedUnique(category: string | null, aoFile: string | undefined): boolean {
  if (category === null) {
    return false;
  }

  return TWO_HANDED_CATEGORIES.has(category) ||
    (MIXED_HANDEDNESS_CATEGORIES.has(category) && aoFile != null &&
      aoFile.toLowerCase().includes(`/twohand${category.toLowerCase()}s/`));
}

/** A text with the game's keyword links (`[Key|Shown]`, `[Key]`) reduced to what they show. */
function shownText(markup: string): string {
  return markup.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/g, (_, key: string, shown?: string) => shown ?? key);
}

/** The class's `ItemClassCategories.Text`, plain and with its link when it carries one; `null` when it has none. */
function classLabelOf(
  itemClass: ItemClassRow | undefined,
  ItemClassCategories: ItemClassCategoryRow[],
): Pick<Item, 'classLabel' | 'classLabelMarkup'> {
  const text = itemClass?.ItemClassCategory != null ? ItemClassCategories[itemClass.ItemClassCategory]?.Text : undefined;

  if (typeof text !== 'string' || text === '') {
    return { classLabel: null };
  }

  const label = shownText(text);

  return label === text ? { classLabel: label } : { classLabel: label, classLabelMarkup: text };
}

/**
 * Effective mod-matching tags: own `Tags`, the template chain's, those its implicit mods add (`Mods.Tags`: Grasping
 * Mail's "Can roll Ring Modifiers" adds `ring`) and `default`, sorted.
 */
function effectiveTags(base: BaseItemTypeRow, template: ItemTemplate, Tags: TagRow[], Mods: ModRow[]): string[] {
  const tags = new Set<string>(['default', ...template.tags]);
  const implicitTags = (base.Implicit_Mods ?? []).flatMap((index) => Mods[index]?.Tags ?? []);

  for (const index of [...(base.Tags ?? []), ...implicitTags]) {
    const id = Tags[index]?.Id;

    if (typeof id === 'string') {
      tags.add(id);
    }
  }

  return [...tags].sort();
}

interface BaseItemTypeRow {
  Id?: string;
  HASH32?: number;
  Name?: string;
  InheritsFrom?: string;
  Width?: number;
  Height?: number;
  ItemClass?: number | null;
  Implicit_Mods?: number[];
  ItemVisualIdentity?: number | null;
  ModDomain?: number | null;
  DropLevel?: number;
  Tags?: number[];
  Unmodifiable?: boolean;
  FlavourText?: number | null;
}

interface ItemClassRow { Id?: string; ItemClassCategory?: number | null; ItemClassFlags?: number[]; CanBeCorrupted?: boolean; CanBeFractured?: boolean }
/** `TwoWeaponSlots` marks a class that takes both hands. */
interface WieldableClassRow { ItemClass?: number | null; TwoWeaponSlots?: boolean }
interface ItemClassCategoryRow { Text?: string }
/** `ItemClass` lists the `ItemClasses` rows a quality type is for. */
interface AlternateQualityTypeRow { ItemClass?: number[] }
interface ModRow {
  Id?: string;
  ModType?: number | null;
  Tags?: number[];
  Stat1?: number | null;
  Stat2?: number | null;
  Stat3?: number | null;
  Stat4?: number | null;
  Stat5?: number | null;
  Stat6?: number | null;
}
interface StatRow { Id?: string }

/** `ItemClasses` lists the `ItemClasses` rows the currency goes on. */
interface CorruptionCurrencyRow { BaseItemType?: number | null; ItemClasses?: number[] }

/**
 * In the id of a currency for an item already corrupted (`CurrencyIncursionDoubleCorrupt`, the Architect's Orb). The
 * table's other one, the Ancient Infuser, corrupts a tablet that is not: "Modifies a Tablet unpredictably and Corrupts it".
 */
const SECOND_CORRUPTION = 'DoubleCorrupt';

/**
 * Tables decoded before a column was read lack it in every row: read on, its flag would be false for all, no base
 * corruptible or none two-handed.
 */
function assertColumn<Row extends object>(table: string, rows: readonly Row[], column: keyof Row & string): void {
  if (rows.length > 0 && rows.every((row) => row[column] === undefined)) {
    throw new Error(`${table} has no ${column} column: decode the tables again with the GGPK_COLUMNS of this version`);
  }
}

/** The item classes with a currency of their own that corrupts them, and those with one that does it again, by `ItemClasses` row. */
function corruptedByCurrency(rows: readonly CorruptionCurrencyRow[], bases: readonly BaseItemTypeRow[]): { once: Set<number>; twice: Set<number> } {
  const isSecond = (row: CorruptionCurrencyRow) => row.BaseItemType != null && bases[row.BaseItemType]?.Id?.includes(SECOND_CORRUPTION) === true;
  const classesOf = (some: readonly CorruptionCurrencyRow[]) => new Set(some.flatMap((row) => row.ItemClasses ?? []));

  return { once: classesOf(rows.filter((row) => !isSecond(row))), twice: classesOf(rows.filter(isSecond)) };
}

/**
 * Whether an item of the class can be corrupted, by its column or, a tablet, whose class says no, by its own currency;
 * and corrupted again. Crystallised Corruption lists the support gems too, which nothing corrupts a first time.
 */
function corruptionOf(
  index: number | null | undefined,
  itemClass: ItemClassRow | undefined,
  { once, twice }: ReturnType<typeof corruptedByCurrency>,
): Pick<Item, 'canBeCorrupted' | 'canBeTwiceCorrupted'> {
  if (index == null || itemClass === undefined) {
    return { canBeCorrupted: null, canBeTwiceCorrupted: null };
  }

  const corrupted = itemClass.CanBeCorrupted === true || once.has(index);

  return { canBeCorrupted: corrupted, canBeTwiceCorrupted: corrupted && twice.has(index) };
}

/** The slots of weapons (martial and caster) and armour, where the Artificer's Orb, Exceptional bases and corruption add sockets. */
const GEAR_SLOTS = new Set(['Weapon', 'Offhand', 'Helm', 'BodyArmour', 'Gloves', 'Boots']);

/** A socket more on an Exceptional base, and one more from corruption, past the base's limit. */
const EXCEPTIONAL_SOCKETS = 1;
const CORRUPTED_SOCKETS = 1;

/**
 * The Vaal Infusers' quality on a weapon, an armour, a ring or an amulet: the default maximum and "exceeding maximum
 * quality by up to 10%" (`CurrencyItems`: Vaal Armourer's, Blacksmith's, Arcanist's and Catalysing Infuser). A Vaal
 * Orb's on a flask or a charm.
 */
const INFUSED_QUALITY = 30;
const CORRUPTED_FLASK_QUALITY = 23;

/**
 * The quality of an item class whose quality types `AlternateQualityTypes` names (rings and amulets by the Catalysts,
 * jewels by the Refined Catalysts), where its template has no `Quality` component: the game's default maximum
 * (`KeywordPopups` `MaximumQuality`: "The default maximum Quality 20%").
 */
const DEFAULT_MAX_QUALITY = 20;

/** The class flag of rings, amulets and belts, whose quality the Vaal Catalysing Infuser raises past its maximum. */
const JEWELLERY_FLAG = 'JEWELLERY';

/**
 * A stat of jewellery that gains bonuses from socketed items as though it was other gear: such jewellery has one hidden
 * socket, which no table holds: a Corona Amulet has one in the game (1.0.1.2.2); a Grasping Ring and a Stalking Belt
 * have the same stat.
 */
const SOCKETABLE_AS_IF = /^local_item_benefit_socketable_as_if_/;

/** "Bejewelled": a base with a jewel socket in place of an augment socket, which gains no augment socket. */
const BEJEWELLED = 'dummy_display_stat_bejewelled_base';

/** The jewel sockets of a Bejewelled base: what the game shows, no table holds it. */
const BEJEWELLED_JEWEL_SOCKETS = 1;

/** The stats of a mod by `Stats.Id`. */
function statsOf(mod: ModRow, Stats: StatRow[]): string[] {
  return [mod.Stat1, mod.Stat2, mod.Stat3, mod.Stat4, mod.Stat5, mod.Stat6].flatMap((stat) => (stat != null && Stats[stat]?.Id ? [Stats[stat]!.Id!] : []));
}

/**
 * The base's sockets and quality: its template's, the hidden socket of jewellery socketable as other gear, and their
 * caps. `quality` is the class's place in `AlternateQualityTypes` (rings, amulets, jewels): a quality its template lacks.
 */
function socketsAndQuality(
  base: BaseItemTypeRow,
  template: ItemTemplate,
  itemClass: ItemClassRow | undefined,
  quality: boolean,
  Mods: ModRow[],
  Stats: StatRow[],
): Pick<Item, 'maxSockets' | 'socketCap' | 'socketsAs' | 'jewelSockets' | 'maxQuality' | 'qualityCap'> {
  const stats = (base.Implicit_Mods ?? []).flatMap((index) => statsOf(Mods[index] ?? {}, Stats));
  const asIf = stats.find((stat) => SOCKETABLE_AS_IF.test(stat));
  const jewelSockets = stats.includes(BEJEWELLED) ? BEJEWELLED_JEWEL_SOCKETS : 0;
  const maxSockets = asIf !== undefined ? Math.max(1, template.maxSockets) : Math.max(0, template.maxSockets - jewelSockets);
  const gear = template.inventoryType !== null && GEAR_SLOTS.has(template.inventoryType) && template.maxSockets > 0;
  // A Bejewelled base gains no augment socket: no Exceptional one, none from corruption or the Artificer's Orb.
  const gainsSockets = gear && jewelSockets === 0;
  const cells = (base.Width ?? 1) * (base.Height ?? 1);
  const maxQuality = template.maxQuality > 0 || !quality ? template.maxQuality : DEFAULT_MAX_QUALITY;
  const jewellery = maxQuality > 0 && (itemClass?.ItemClassFlags ?? []).some((flag) => itemClassFlag(flag) === JEWELLERY_FLAG);

  return {
    maxSockets,
    socketCap: gainsSockets ? Math.min(cells, maxSockets + EXCEPTIONAL_SOCKETS + CORRUPTED_SOCKETS) : maxSockets,
    // `..._as_if_gloves` -> "Gloves", `..._as_if_body_armour` -> "Body Armour": the item class's name.
    socketsAs:
      asIf === undefined
        ? null
        : asIf
            .replace(SOCKETABLE_AS_IF, '')
            .split('_')
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' '),
    jewelSockets,
    maxQuality,
    qualityCap: gear || jewellery ? INFUSED_QUALITY : template.inventoryType === 'Flask' ? CORRUPTED_FLASK_QUALITY : maxQuality,
  };
}
interface ModTypeRow { Name?: string }

/**
 * The charm slots every belt has. The game's data gives most belts no charm slot implicit (`BaseItemTypes.Implicit_Mods`
 * of a Heavy Belt lists only its stun threshold), though the game shows one ("Has 2 Charm Slots"): it rolls on the item.
 * Path of Building gives every belt without one this mod, the widest roll (`Export/Scripts/bases.lua`); so does this.
 */
const BELT_CHARM_SLOTS = 'BeltImplicitCharmSlots3';

/** The `ModType` of a charm slot implicit, by which a belt that has one is told. */
const CHARM_SLOTS_TYPE = 'CharmSlots';

/**
 * A base's implicit mods, as `Mods.Id`, a belt's charm slots added last where its data has none ({@link BELT_CHARM_SLOTS}):
 * the game lists them after the belt's own ("26(20-30)% increased Stun Threshold", then "Has 2(1-3) Charm Slots").
 */
function implicitsOf(base: BaseItemTypeRow, classId: string | null, Mods: ModRow[], ModType: ModTypeRow[]): string[] {
  const rows = (base.Implicit_Mods ?? []).flatMap((index) => Mods[index] ?? []);
  const ids = rows.flatMap((mod) => (typeof mod.Id === 'string' ? [mod.Id] : []));
  const hasCharmSlots = rows.some((mod) => mod.ModType != null && ModType[mod.ModType]?.Name === CHARM_SLOTS_TYPE);

  return classId === 'Belt' && !hasCharmSlots && Mods.some((mod) => mod.Id === BELT_CHARM_SLOTS) ? [...ids, BELT_CHARM_SLOTS] : ids;
}
interface TagRow { Id?: string }
interface ItemVisualIdentityRow { Id?: string; HASH16?: number; DDSFile?: string; AOFile?: string }
interface AttributeRequirementRow { BaseItemType?: number | null; ReqStr?: number; ReqDex?: number; ReqInt?: number }
interface ArmourTypeRow { BaseItemType?: number | null; Armour?: number; Evasion?: number; EnergyShield?: number; Ward?: number }
interface ShieldTypeRow { BaseItemType?: number | null; Block?: number }
interface WeaponTypeRow { BaseItemType?: number | null; CritChance?: number; Speed?: number; DamageMin?: number; DamageMax?: number; RangeMax?: number; ReloadTime?: number }
interface ItemSpiritRow { BaseItemType?: number | null; SpiritGranted?: number }

interface UniqueOriginRow { Unique: number; Origin: number }
interface OriginRow { Id: string; Format: string }
interface UniqueJewelLimitRow { JewelName: number; Limit: number }
interface UniqueStashLayoutRow {
  WordsKey?: number | null;
  ItemVisualIdentityKey?: number | null;
  UniqueStashTypesKey?: number | null;
  ShowIfEmptyStandard?: boolean;
  ShowIfEmptyChallengeLeague?: boolean;
}

interface WordsRow { Text?: string; Text2?: string }
interface UniqueStashTypesRow { Id?: string }
interface FlavourTextRow { Id?: string; Text?: string }

/** Unique id shared by `ItemVisualIdentity` and `FlavourText` (art variant dropped: `FourUniqueRing33_a` -> `FourUniqueRing33`), as PoB joins them. */
function normalizeUniqueId(id: string): string {
  return /^[^_]+/.exec(id)?.[0] ?? id;
}

/**
 * `UniqueStashTypes` lumps every unique flask under `Flask`, but its `ItemVisualIdentity.AOFile` still names the
 * base flask model. That is the only unique-to-base signal .dat leaks. Returns `Life Flask` / `Mana Flask`, else the category.
 */
function refineFlaskCategory(category: string | null, aoFile: string | undefined): string | null {
  if (category !== 'Flask' || aoFile == null) {
    return category;
  }

  if (/FlaskLife/i.test(aoFile)) {
    return 'Life Flask';
  }

  if (/FlaskMana/i.test(aoFile)) {
    return 'Mana Flask';
  }

  return category;
}

/** A base absent from both tables is absent from the map, so a consumer can tell "no defensive row" from "stat 0". */
function armourByBaseIndex(ArmourTypes: ArmourTypeRow[], ShieldTypes: ShieldTypeRow[]): Map<number, ItemArmour> {
  const map = new Map<number, ItemArmour>();

  for (const row of ArmourTypes) {
    if (row.BaseItemType != null) {
      map.set(row.BaseItemType, {
        armour: row.Armour ?? 0,
        evasion: row.Evasion ?? 0,
        energyShield: row.EnergyShield ?? 0,
        ward: row.Ward ?? 0,
        block: 0,
      });
    }
  }

  for (const row of ShieldTypes) {
    if (row.BaseItemType == null) {
      continue;
    }

    const existing = map.get(row.BaseItemType);

    if (existing) {
      existing.block = row.Block ?? 0;
    } else {
      map.set(row.BaseItemType, { armour: 0, evasion: 0, energyShield: 0, ward: 0, block: row.Block ?? 0 });
    }
  }

  return map;
}

function weaponByBaseIndex(WeaponTypes: WeaponTypeRow[]): Map<number, ItemWeapon> {
  const map = new Map<number, ItemWeapon>();

  for (const row of WeaponTypes) {
    if (row.BaseItemType != null) {
      map.set(row.BaseItemType, {
        damageMin: row.DamageMin ?? 0,
        damageMax: row.DamageMax ?? 0,
        critical: row.CritChance ?? 0,
        attackTime: row.Speed ?? 0,
        rangeMax: row.RangeMax ?? 0,
        reloadTime: row.ReloadTime ?? 0,
      });
    }
  }

  return map;
}

function spiritByBaseIndex(ItemSpirit: ItemSpiritRow[]): Map<number, number> {
  const map = new Map<number, number>();

  for (const row of ItemSpirit) {
    if (row.BaseItemType != null) {
      map.set(row.BaseItemType, row.SpiritGranted ?? 0);
    }
  }

  return map;
}

function splitFlavourText(text: string): string[] | null {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');

  return lines.length > 0 ? lines : null;
}

export async function buildItems(source: GgpkSource): Promise<ItemData> {
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const ItemClasses = (await source.table('ItemClasses')) as ItemClassRow[];

  assertColumn('BaseItemTypes', BaseItemTypes, 'Unmodifiable');
  assertColumn('ItemClasses', ItemClasses, 'CanBeCorrupted');
  assertColumn('ItemClasses', ItemClasses, 'CanBeFractured');

  const corruption = corruptedByCurrency((await source.table('Incursion2CorruptionCurrencies')) as CorruptionCurrencyRow[], BaseItemTypes);

  const ItemVisualIdentity = (await source.table('ItemVisualIdentity')) as ItemVisualIdentityRow[];
  const AttributeRequirements = (await source.table('AttributeRequirements')) as AttributeRequirementRow[];
  const ArmourTypes = (await source.table('ArmourTypes')) as ArmourTypeRow[];
  const ShieldTypes = (await source.table('ShieldTypes')) as ShieldTypeRow[];
  const WeaponTypes = (await source.table('WeaponTypes')) as WeaponTypeRow[];
  const ItemSpirit = (await source.table('ItemSpirit')) as ItemSpiritRow[];
  const Tags = (await source.table('Tags')) as TagRow[];
  const ItemClassCategories = (await source.table('ItemClassCategories')) as ItemClassCategoryRow[];
  const Mods = (await source.table('Mods')) as ModRow[];
  const Stats = (await source.table('Stats')) as StatRow[];
  const ModType = (await source.table('ModType')) as ModTypeRow[];
  const AlternateQualityTypes = (await source.table('AlternateQualityTypes')) as AlternateQualityTypeRow[];
  const WieldableClasses = (await source.table('WieldableClasses')) as WieldableClassRow[];
  const FlavourText = (await source.table('FlavourText')) as FlavourTextRow[];

  assertColumn('WieldableClasses', WieldableClasses, 'TwoWeaponSlots');

  // The item classes that take both hands (a sword's, a bow's), by `ItemClasses` row.
  const twoHandedClasses = new Set(WieldableClasses.flatMap((row) => (row.TwoWeaponSlots && row.ItemClass != null ? [row.ItemClass] : [])));
  // The item classes with quality types (rings, amulets, jewels), by `ItemClasses` row.
  const qualityClasses = new Set(AlternateQualityTypes.flatMap((row) => row.ItemClass ?? []));

  const reqByBaseIndex = new Map<number, AttributeRequirementRow>();

  for (const row of AttributeRequirements) {
    if (row.BaseItemType != null) {
      reqByBaseIndex.set(row.BaseItemType, row);
    }
  }

  // Bases share most of their template chain: each file is read once.
  const templateFiles = new Map<string, Promise<ItemTemplateFile | null>>();
  const templates = new Map<string, ItemTemplate>();

  const templateIds = [...new Set(BaseItemTypes.map((base) => base.InheritsFrom ?? ''))];
  const loaded = await mapConcurrent(templateIds, TEMPLATE_CONCURRENCY, (id) => loadItemTemplate(source, id, templateFiles));

  templateIds.forEach((id, index) => templates.set(id, loaded[index]!));

  const flaskByBase = await buildFlasks(source);
  const skillsByBase = await buildGrantedSkills(source);
  const armourByBase = armourByBaseIndex(ArmourTypes, ShieldTypes);
  const weaponByBase = weaponByBaseIndex(WeaponTypes);
  const spiritByBase = spiritByBaseIndex(ItemSpirit);

  const items: ItemData = {};
  // Every displayable row of each base's name and item class, each as a base: rows not all the same are its variants.
  const rowsByName = new Map<string, { row: number; fields: Omit<Item, 'baseVariants'> }[]>();

  BaseItemTypes.forEach((base, baseIndex) => {
    const name = base.Name;

    if (typeof name !== 'string' || name === '' || isPlaceholder(name)) {
      return;
    }

    if (base.ItemVisualIdentity == null) {
      return; // no art reference - not a displayable equipment base
    }

    const itemClass = base.ItemClass != null ? ItemClasses[base.ItemClass] : undefined;
    const classId = itemClass?.Id ?? null;
    const req = reqByBaseIndex.get(baseIndex);
    const template = templates.get(base.InheritsFrom ?? '')!;
    const fields: Omit<Item, 'baseVariants'> = {
      rarity: 'normal',
      itemId: base.Id ?? null,
      // Every row of the table has its number.
      hash: base.HASH32!,
      internalName: null,
      icon: ItemVisualIdentity[base.ItemVisualIdentity]?.DDSFile ?? null,
      itemClass: classId,
      ...classLabelOf(itemClass, ItemClassCategories),
      category: null,
      // Own keys only: a class named like an Object member must not find the prototype.
      gearCategory: classId != null && Object.hasOwn(GEAR_CATEGORY_BY_CLASS, classId) ? GEAR_CATEGORY_BY_CLASS[classId]! : null,
      twoHanded: base.ItemClass != null && twoHandedClasses.has(base.ItemClass),
      req: {
        str: req?.ReqStr ?? 0,
        dex: req?.ReqDex ?? 0,
        int: req?.ReqInt ?? 0,
      },
      armour: armourByBase.get(baseIndex) ?? null,
      weapon: weaponByBase.get(baseIndex) ?? null,
      spirit: spiritByBase.get(baseIndex) ?? 0,
      flask: flaskByBase.get(baseIndex) ?? null,
      grantedSkills: skillsByBase.get(baseIndex) ?? [],
      dropLevel: base.DropLevel ?? 0,
      flavourText: splitFlavourText(FlavourText[base.FlavourText ?? -1]?.Text ?? ''),
      modDomain: modDomainName(base.ModDomain),
      modDomainId: base.ModDomain ?? null,
      tags: effectiveTags(base, template, Tags, Mods),
      ...socketsAndQuality(base, template, itemClass, base.ItemClass != null && qualityClasses.has(base.ItemClass), Mods, Stats),
      inventoryType: template.inventoryType,
      rarities: template.rarities,
      classFlags: (itemClass?.ItemClassFlags ?? []).flatMap((flag) => itemClassFlag(flag) ?? []),
      ...corruptionOf(base.ItemClass, itemClass, corruption),
      canBeFractured: itemClass === undefined ? null : itemClass.CanBeFractured === true,
      unmodifiable: base.Unmodifiable === true,
      limit: null,
      origin: null,
      width: base.Width ?? null,
      height: base.Height ?? null,
      implicits: implicitsOf(base, classId, Mods, ModType),
      showIfEmpty: null,
      variants: null,
    };

    // First displayable base seen for a name wins (bases can repeat a name).
    if (!items[name]) {
      items[name] = { ...fields, baseVariants: null };
    }

    // A row of another item class is another thing of the name (a quest key, a support gem), no variant of the base.
    if (fields.itemClass === items[name]!.itemClass) {
      rowsByName.set(name, [...(rowsByName.get(name) ?? []), { row: baseIndex, fields }]);
    }
  });

  for (const [name, rows] of rowsByName) {
    // Gear only (a quest key's rows are no item a player puts together); one base when all are the same but for their ids.
    if (items[name]!.gearCategory !== null && new Set(rows.map(({ fields }) => JSON.stringify({ ...fields, itemId: null }))).size > 1) {
      items[name]!.baseVariants = rows.map(({ row, fields }) => {
        // Every BaseItemTypes row has an id.
        const id = BaseItemTypes[row]!.Id!.slice(BaseItemTypes[row]!.Id!.lastIndexOf('/') + 1);

        return { id, uniqueOnly: id.includes('Unique'), ...fields };
      });
    }
  }

  await addUniques(source, items, ItemVisualIdentity);

  return items;
}

/** Uniques overwrite only a skill gem base of their name. Their stash category and drop model provide handedness. */
async function addUniques(
  source: GgpkSource,
  items: ItemData,
  ItemVisualIdentity: ItemVisualIdentityRow[],
): Promise<void> {
  const UniqueStashLayout = (await source.table('UniqueStashLayout')) as UniqueStashLayoutRow[];
  const Words = (await source.table('Words')) as WordsRow[];
  const UniqueStashTypes = (await source.table('UniqueStashTypes')) as UniqueStashTypesRow[];
  const FlavourText = (await source.table('FlavourText')) as FlavourTextRow[];
  const limits = new Map(((await source.table('UniqueJewelLimits')) as unknown as UniqueJewelLimitRow[]).map((row) => [row.JewelName, row.Limit]));

  // Nothing links a unique to its flavour text, as a base is to its own; it lines up by the normalized ItemVisualIdentity/FlavourText id. First row wins.
  const flavourByUniqueId = new Map<string, string[]>();

  for (const row of FlavourText) {
    if (typeof row.Id !== 'string' || typeof row.Text !== 'string') {
      continue;
    }

    const key = normalizeUniqueId(row.Id);
    const lines = splitFlavourText(row.Text);

    if (lines && !flavourByUniqueId.has(key)) {
      flavourByUniqueId.set(key, lines);
    }
  }

  const Origins = (await source.table('Origin')) as unknown as OriginRow[];
  const origins = new Map(((await source.table('UniqueOrigins')) as unknown as UniqueOriginRow[]).map((row): [number, ItemOrigin] => {
    const { Id, Format } = Origins[row.Origin]!;

    return [row.Unique, { id: Id, format: Format }];
  }));

  // The uniques this table made: a later row of one is another of its variants.
  const uniques = new Set<string>();

  for (const row of UniqueStashLayout) {
    const words = row.WordsKey != null ? Words[row.WordsKey] : undefined;
    const internalName = words?.Text;

    if (typeof internalName !== 'string' || internalName === '' || isPlaceholder(internalName)) {
      continue;
    }

    // The name the game shows: the key, as Path of Building names uniques.
    const name = words!.Text2;

    if (typeof name !== 'string') {
      throw new Error(`Words has no Text2 for ${internalName}: decode the Words table again with its Text2 column`);
    }

    if (name === '') {
      throw new Error(`Words row ${row.WordsKey} (${internalName}) has an empty Text2: the game shows the unique under no name`);
    }

    const visual = row.ItemVisualIdentityKey != null ? ItemVisualIdentity[row.ItemVisualIdentityKey] : undefined;
    const variant: ItemVariant = {
      icon: visual?.DDSFile ?? null,
      showIfEmpty: { standard: row.ShowIfEmptyStandard === true, league: row.ShowIfEmptyChallengeLeague === true },
    };

    if (uniques.has(name)) {
      // Made from an earlier row of this table, with its variants.
      items[name]!.variants!.push(variant);
      continue;
    }

    // An equipment base wins a name clash and a skill gem loses it; the first layout row for a unique wins.
    const claimed = items[name];

    if (claimed && !(claimed.rarity === 'normal' && claimed.itemClass != null && SKILL_GEM_CLASS.test(claimed.itemClass))) {
      continue;
    }

    const stashCategory = row.UniqueStashTypesKey != null ? UniqueStashTypes[row.UniqueStashTypesKey]?.Id ?? null : null;
    const category = refineFlaskCategory(stashCategory, visual?.AOFile);
    const flavourText = visual?.Id != null ? flavourByUniqueId.get(normalizeUniqueId(visual.Id)) ?? null : null;

    uniques.add(name);
    items[name] = {
      rarity: 'unique',
      itemId: null,
      hash: visual?.HASH16 ?? null,
      internalName,
      icon: variant.icon,
      itemClass: null,
      classLabel: null,
      category,
      gearCategory: uniqueGearCategory(category),
      twoHanded: isTwoHandedUnique(category, visual?.AOFile),
      req: { str: 0, dex: 0, int: 0 },
      armour: null,
      weapon: null,
      spirit: 0,
      flask: null,
      grantedSkills: [],
      dropLevel: 0,
      flavourText,
      modDomain: null,
      modDomainId: null,
      tags: [],
      maxSockets: null,
      jewelSockets: null,
      socketCap: null,
      socketsAs: null,
      inventoryType: null,
      rarities: null,
      maxQuality: null,
      qualityCap: null,
      classFlags: null,
      canBeCorrupted: null,
      canBeTwiceCorrupted: null,
      canBeFractured: null,
      unmodifiable: null,
      limit: limits.get(row.WordsKey!) ?? null,
      origin: origins.get(row.WordsKey!) ?? null,
      width: null,
      height: null,
      implicits: [],
      showIfEmpty: variant.showIfEmpty,
      variants: [variant],
      baseVariants: null,
    };
  }
}
