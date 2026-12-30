/**
 * An item put together from the parts an app stores (its base or unique, rarity, mods, sockets, jewels), each part
 * checked by the game's rules: the item, one the game can have and the same for the paper doll and the tooltip, or an
 * error with every problem of the parts.
 */

import { boneFits, canCorrupt, countedMod, enchantmentKind, fitsItemLevel, goesOn, isBloodforged, isDesecrated } from '@poe2-toolkit/mod-extractor/rolls';
import type { AffixLimits, AffixMod, AffixRarity, Bone, ModSource } from '@poe2-toolkit/mod-extractor/rolls';

import { itemBase } from './bases.js';
import { uniqueDefinition, uniqueLines } from './definitions.js';
import { corruptsAnother, enchantLimits } from './enchants.js';
import { jewelProblem, jewelSocketLimit, jewelSocketsMade, putJewel, withJewelSockets } from './jewels.js';
import { affixLimits, craftedLimit, qualityLimit, socketLimit } from './limits.js';
import { own } from './own.js';
import { itemAugmentSlots, itemTags } from './slots.js';
import { heldProblem, newItem, put, withSockets } from './sockets.js';
import type { SocketData } from './sockets.js';
import { itemDefinition } from './stonefist.js';
import type { CoreBase, CoreBaseVariant, CoreMod, CoreQualityType, ExplicitMod, ItemInstance, ItemMod, ItemRarity, JewelProblem, SocketProblem, UniqueModLine } from './types.js';
import { checkUniqueDefinitions, rangesFor, uniqueOf } from './uniques.js';
import { isVaalMod, notReplaced, vaalModProblems } from './vaal.js';

/** A mod as {@link assembleItem} reads it: its rolls, and what says where it rolls (mod-extractor's `Mod` fits). */
export type AssembleMod = CoreMod & AffixMod;

/** The data an item is put together against: item-extractor's items, rune-extractor's augments, mod-extractor's mods. */
export interface AssembleData extends SocketData {
  mods: Readonly<Record<string, AssembleMod>>;
  /**
   * The ways mods go on items their spawn weights keep them off, as an app supplies them (mod-extractor's `ModSource`:
   * a mod seen on trade, the `HandWraps*` ones of a Martial Artist's Fists of Stone) and an essence's or the Genesis
   * Tree's or a Liquid Emotion's (its `essenceSources`, `genesisTreeSources`, `liquidEmotionSources`): an explicit one puts on the item is not `not-on-base`.
   */
  modSources?: readonly ModSource[];
  /**
   * The Abyssal bones (mod-extractor's `bones`): a desecrated mod goes on only where one of them puts it, an Altered
   * Collarbone's `GenesisTree*` mods on jewellery among them. Without them, by its spawn weights and the item's tags alone.
   */
  bones?: readonly Bone[];
  /** item-extractor's `qualityTypes`: the kinds of quality `ItemParts.qualityType` names, and the classes that take each. */
  qualityTypes?: Readonly<Record<string, CoreQualityType>>;
}

/** An item as an app stores it, before it is checked. */
export interface ItemParts {
  /**
   * item-extractor's key of the base. A unique's is its definition's and may be left out, but for gloves a Martial Artist
   * wears: give `Fists of Stone` or `Runeforged Fists of Stone`, or their mods are checked against the gloves' own.
   */
  base?: string;
  /** The row of the base's name it is (an id of the base's `baseVariants`); a unique's is its definition's. */
  baseVariant?: string;
  /** A unique by its key (item-extractor's `uniqueList`), made from its definition (`data.uniques`). */
  unique?: string;
  /** A unique's options: a choice of its definition to one of its options. */
  picks?: Readonly<Record<string, string>>;
  /** Kept where the mods fit it; from the mods where not given (none normal, a prefix and a suffix at most magic, else rare). */
  rarity?: ItemRarity;
  /**
   * 1 to 100: no mod of a higher level goes on. Leave it out for an item a player has: some carry mods above what their
   * level rolls (README).
   */
  itemLevel?: number;
  quality?: number;
  /** The kind of the quality, a key of `data.qualityTypes` (item-extractor's): one its item class takes, with a quality. */
  qualityType?: string;
  /** Only where the base can be corrupted (its `canBeCorrupted`). */
  corrupted?: boolean;
  /** Corrupted a second time: a corrupted item only, where the base can be (its `canBeTwiceCorrupted`). */
  twiceCorrupted?: boolean;
  /** Sanctified, a rare item only: each mod's values as far as 78% to 122% of its roll's (the game's `Sanctified` keyword). */
  sanctified?: boolean;
  /** A mirrored copy. */
  mirrored?: boolean;
  /** Under Hinekora's Lock. */
  hinekorasLock?: boolean;
  /** A foil unique: a unique only. */
  foil?: boolean;
  /** An Exceptional base: one socket more. Only where the base can be one. */
  exceptional?: boolean;
  /** The base's implicits as rolled; a unique's, its definition's at these values. */
  implicits?: readonly ItemMod[];
  /**
   * The mods put on a magic or rare item, with their marks; a unique's, its definition's at these values. With a Vaal
   * unique modifier among them, name all of the unique's own it still has: those left out are the ones replaced.
   */
  explicits?: readonly ExplicitMod[];
  /** Its enchantments: a corrupted item's, and an amulet's instilled notables (`GrantedPassive`, the notable's skill id its value). */
  enchants?: readonly ItemMod[];
  /** An augment's name per socket, `null` for an empty one: as many sockets as given, the base's without. */
  sockets?: readonly (string | null)[];
  /** A jewel per jewel socket, itself parts of an item. */
  jewels?: readonly (ItemParts | null)[];
  /** The augment that destroyed the item's sockets (Cadigan's Epiphany), as `ItemInstance` keeps it. */
  socketsDestroyedBy?: string;
}

/** How {@link assembleItem} reads the parts. */
export interface AssembleOptions {
  /**
   * For an item a player has, whose mods may hold values from before the game changed their rolls: given, a value outside
   * its roll is kept as it is and told here, its problem `range`, where the parts would make no item without it. A jewel's
   * own come without its socket.
   */
  onLegacyValue?: (problem: ItemProblem) => void;
}

/** The data and the options, as the parts are checked. */
type Assembly = AssembleData & AssembleOptions;

/** Records why a mod does not go on the item; `false` for one kept all the same, a value from before its roll changed. */
function reported({ onLegacyValue }: Assembly, problem: ItemProblem | null, problems: ItemProblem[]): boolean {
  if (problem === null) {
    return false;
  }

  if (problem.problem === 'range' && onLegacyValue !== undefined) {
    onLegacyValue(problem);

    return false;
  }

  problems.push(problem);

  return true;
}

/** The part of the item a problem is with. */
export type ItemPart =
  | 'base'
  | 'baseVariant'
  | 'unique'
  | 'pick'
  | 'rarity'
  | 'itemLevel'
  | 'quality'
  | 'qualityType'
  | 'corrupted'
  | 'twiceCorrupted'
  | 'sanctified'
  | 'foil'
  | 'exceptional'
  | 'implicit'
  | 'explicit'
  | 'enchant'
  | 'socket'
  | 'socketsDestroyedBy'
  | 'jewel';

/** Why a part does not fit. */
export type ItemPartProblem =
  /** The data has no such base, unique, mod, option or augment. */
  | 'unknown'
  /** A base or a row of it given for a unique other than its definition's: the definition's is kept. */
  | 'unique-base'
  /**
   * The rarity a unique or a base does not have, or one the mods do not fit (a unique's not unique); a row of a base only
   * a unique is on, given for another item; corrupted, once or twice, on a base that cannot be; a kind of quality its class does not take.
   */
  | 'not-on-base'
  /** Sanctified, or a mod marked desecrated, on an item that is not rare. */
  | 'not-rare'
  /** Foil on an item that is not a unique. */
  | 'not-unique'
  /** A mod over the rarity's prefixes or suffixes; a crafted one over the item's (`craftedLimit`), a second desecrated one on an item not corrupted; a second Bloodforged one; an enchantment over what the item holds of its kind (`enchantLimits`); a Vaal unique modifier over the two a unique holds; a quality over the item's limit, a kind of quality without any; a socket past the item's sockets. */
  | 'limit'
  /** A mod given another number of values than it has rolls, or one that is no number. */
  | 'values'
  /**
   * A value outside its roll (a unique's line's own range where it has one; on a sanctified item, 78% to 122% of it);
   * an item level outside 1 to 100.
   */
  | 'range'
  /** A mod sharing a family with one kept before it. */
  | 'family'
  /** A mod kept already. */
  | 'duplicate'
  /** A mod that goes on from an item level above the item's (mod-extractor's `spawnLevel`), put on by no source and not fractured. */
  | 'item-level'
  /** A mod marked fractured on a base none can be fractured on (its `canBeFractured`), or on a desecrated mod. */
  | 'not-fracturable'
  /** A Bloodforged mod (mod-extractor's `isBloodforged`) not marked fractured: a Bloodmark makes a fractured one. */
  | 'not-fractured'
  /** An implicit or an enchantment marked fractured, crafted or desecrated: only an explicit mod is. */
  | 'not-explicit'
  /** An explicit that is no prefix and no suffix. */
  | 'not-affix'
  /** An enchantment that is none: neither a corruption's mod nor an instilled notable. */
  | 'not-enchant'
  /** A corruption's enchantment, a second corruption or a Vaal unique modifier on an item that is not corrupted. */
  | 'not-corrupted'
  /** An implicit the base does not have. */
  | 'not-implicit'
  /** A unique's mod its definition does not give at its options, nor a Vaal Cultivation Orb puts on it. */
  | 'not-in-definition'
  /** A mod of its own that a unique with Vaal unique modifiers lacks, where it lacks more than those can have replaced. */
  | 'missing'
  /** A jewel whose own parts do not all fit: see its `problems`. */
  | 'jewel'
  /** A unique whose definition does not fit the data (`checkUniqueDefinitions` says why). */
  | 'definition'
  | SocketProblem
  | JewelProblem;

/** What does not fit: the part, its index for a mod, a socket or a jewel, the id it names, why, and a jewel's own problems. */
export interface ItemProblem {
  part: ItemPart;
  index?: number;
  id?: string;
  problem: ItemPartProblem;
  /** A jewel's own problems, for `jewel`. */
  problems?: readonly ItemProblem[];
}

/** Parts that make no item the game can have, every problem of them in `problems` ({@link assembleItem} lists them). */
export class ItemPartsError extends Error {
  constructor(readonly problems: readonly ItemProblem[]) {
    super(`the parts make no valid item: ${problems.map(({ part, index, id, problem }) => [part, index, id, problem].filter((each) => each !== undefined).join(' ')).join('; ')}`);
    this.name = 'ItemPartsError';
  }
}

const AFFIX_TYPES = { Prefix: 'prefixes', Suffix: 'suffixes' } as const;

/** The highest item level the game gives. */
const MAX_ITEM_LEVEL = 100;

/** Whether the values fit the ranges: as many, each a number and within. */
function valuesProblem(values: readonly number[], ranges: readonly (readonly [number, number])[]): 'values' | 'range' | null {
  // A value that is no number is no value from before a change either (`onLegacyValue`).
  if (values.length !== ranges.length || !values.every(Number.isFinite)) {
    return 'values';
  }

  return values.every((value, roll) => value >= ranges[roll]![0] && value <= ranges[roll]![1]) ? null : 'range';
}

/**
 * What sanctifying multiplies each value of a modifier by, at most and at least: the game's own words
 * (`KeywordPopups` `Sanctified`): "multiply the values of an items modifiers by a random value ranging from 78% to 122%
 * for each modifier".
 */
const SANCTIFIED = { least: 0.78, most: 1.22 } as const;

/**
 * Each roll's range: a unique line's own, else the mod's; on a sanctified item, as far as sanctifying takes it either
 * way (a negative roll's too), rounded out.
 */
function rangesOf(mod: CoreMod, line: UniqueModLine | undefined, sanctified: boolean): readonly (readonly [number, number])[] {
  const ranges = line?.rolls ?? mod.rolls.map((roll) => [roll.min, roll.max] as const);

  return sanctified
    ? ranges.map(([min, max]) => [Math.floor(Math.min(min * SANCTIFIED.least, min * SANCTIFIED.most)), Math.ceil(Math.max(max * SANCTIFIED.least, max * SANCTIFIED.most))] as const)
    : ranges;
}

/** The rarity the item's explicits fit: none normal, within a magic item's limits ({@link affixLimits}) magic, else rare, as with a desecrated one. */
function rarityOf(data: AssembleData, item: ItemInstance & { explicits: readonly ExplicitMod[] }): ItemRarity {
  const { explicits } = item;
  const count = (type: string) =>
    explicits.filter((mod) => {
      const known = own(data.mods, mod.id);

      return known !== undefined && countedMod(data.mods, known).generationType === type;
    }).length;
  const magic = affixLimits(data, item, 'magic');

  if (explicits.length === 0) {
    return 'normal';
  }

  // The bones desecrate a rare item alone.
  if (explicits.some((mod) => desecratedOn(data, mod, own(data.mods, mod.id)))) {
    return 'rare';
  }

  return count('Prefix') <= magic.prefixes && count('Suffix') <= magic.suffixes ? 'magic' : 'rare';
}

/** Whether a mod on an item is desecrated: marked so, or of the desecrated pool, one of Fists of Stone as what it was. */
const desecratedOn = (data: AssembleData, mod: ExplicitMod, known: AssembleMod | undefined): boolean =>
  mod.desecrated === true || (known !== undefined && isDesecrated(countedMod(data.mods, known)));

/** Whether a mod has a mark, which only an explicit's type lets it: data from elsewhere may still give one. */
const isMarked = ({ fractured, crafted, desecrated }: ExplicitMod): boolean => fractured === true || crafted === true || desecrated === true;

/** A base's implicits as given: each one of the base's, of a known mod, without a mark, its values within its rolls. */
function baseImplicits(data: Assembly, base: CoreBase, given: readonly ItemMod[], sanctified: boolean, problems: ItemProblem[]): ItemMod[] {
  return given.filter((mod, index) => {
    const known = own(data.mods, mod.id);
    const problem =
      known === undefined ? 'unknown' : !(base.implicits ?? []).includes(mod.id) ? 'not-implicit' : isMarked(mod) ? 'not-explicit' : valuesProblem(mod.values, rangesOf(known, undefined, sanctified));

    return !reported(data, problem === null ? null : { part: 'implicit', index, id: mod.id, problem }, problems);
  });
}

/** Why an enchantment does not go on the item after those kept, or `null`. */
function enchantProblem(data: AssembleData, base: CoreBase, made: ItemInstance, parts: ItemParts, kept: readonly ItemMod[], mod: ItemMod): ItemPartProblem | null {
  const known = own(data.mods, mod.id);
  const kind = known === undefined ? null : enchantmentKind(mod.id, known);

  if (known === undefined || kind === null) {
    return known === undefined ? 'unknown' : 'not-enchant';
  }

  if (kept.some((other) => other.id === mod.id)) {
    return 'duplicate';
  }

  if (isMarked(mod)) {
    return 'not-explicit';
  }

  // The value is a notable's skill id, which the mod's own roll of 0 to 0 leaves to the item.
  if (kind === 'instilled') {
    return mod.values.length === 1 && Number.isInteger(mod.values[0]) && mod.values[0]! > 0 ? null : 'values';
  }

  if (parts.corrupted !== true) {
    return 'not-corrupted';
  }

  const item = { modDomain: base.modDomain ?? null, modDomainId: base.modDomainId ?? null, tags: base.tags ?? [], itemClass: base.itemClass };

  if (corruptsAnother(data, made, base, mod.id) || !canCorrupt(item, mod.id, known)) {
    return 'not-on-base';
  }

  if (kept.filter((other) => !isInstilled(data, other.id)).length >= enchantLimits(data, { ...made, corrupted: true }).corruptions) {
    return 'limit';
  }

  return valuesProblem(mod.values, rangesOf(known, undefined, parts.sanctified === true));
}

/** Whether a mod is an instilled notable. */
function isInstilled(data: AssembleData, id: string): boolean {
  const known = own(data.mods, id);

  return known !== undefined && enchantmentKind(id, known) === 'instilled';
}

/** The enchantments as given, each kept where it goes on the item. */
function assembledEnchants(data: Assembly, base: CoreBase, made: ItemInstance, parts: ItemParts, problems: ItemProblem[]): ItemMod[] {
  return (parts.enchants ?? []).reduce<ItemMod[]>((kept, mod, index) => {
    const problem = enchantProblem(data, base, made, parts, kept, mod);

    return reported(data, problem === null ? null : { part: 'enchant', index, id: mod.id, problem }, problems) ? kept : [...kept, mod];
  }, []);
}

/** What an explicit is checked against beside the base: the item's rarity, its item level, whether it is sanctified. */
interface ExplicitRules {
  rarity: AffixRarity;
  /** The most prefixes and suffixes at that rarity ({@link affixLimits}). */
  limits: AffixLimits;
  /** The most crafted mods ({@link craftedLimit}). */
  crafted: number;
  /** None given: no mod is kept off by its level. */
  itemLevel: number | undefined;
  sanctified: boolean;
  /** Whether it is corrupted: only then does it hold more than one desecrated mod (Omen of Putrefaction's). */
  corrupted: boolean;
  /** The base's name, which a source of a mod may name. */
  base: string;
  /** The tags the item carries, its base's and those of the augments given for its sockets. */
  tags: readonly string[];
}

/** The bones that may have desecrated an item of the base at its item level; none given, the data has none to ask. */
function bonesOf(data: AssembleData, base: CoreBase, itemLevel: number | undefined): readonly Bone[] | undefined {
  return data.bones?.filter((bone) => boneFits(base, bone, itemLevel));
}

/**
 * Whether the item level lets a mod on. It does not hold a fractured one back: Grim Scratch, a wand of item level 8, has a
 * fractured mod of level 16 in the game (1.0.1.2.2). It does a Bloodforged one, fractured as it always is: reforging puts
 * it on, and none of the 85 items of players seen with one is below its level (65; the lowest is 78).
 */
function levelLets(on: Parameters<typeof fitsItemLevel>[0], mod: ExplicitMod, known: AssembleMod, itemLevel: number | undefined, sources: AssembleData['modSources']): boolean {
  return (mod.fractured === true && !isBloodforged(known)) || fitsItemLevel(on, mod.id, known, itemLevel, sources);
}

/**
 * Why an explicit's marks do not go on the item after those kept, or `null`; a unique's too. A mod of the desecrated pool
 * is a unique's own where its definition gives it (Heart of the Well's `UniqueHeart*`, those a desecration puts on Undying
 * Hate, up to four): marked or not it goes on, and only the mark on another mod is held to a rare item's rules.
 */
function markProblem(
  data: AssembleData,
  base: CoreBase,
  { rarity, corrupted, crafted }: { rarity: ItemRarity; corrupted: boolean; crafted: number },
  kept: readonly ExplicitMod[],
  mod: ExplicitMod,
  known: AssembleMod,
): ItemPartProblem | null {
  const itsOwn = rarity === 'unique' && isDesecrated(countedMod(data.mods, known));
  const desecrated = rarity === 'unique' ? mod.desecrated === true : desecratedOn(data, mod, known);

  if (mod.fractured === true && (desecrated || base.canBeFractured === false)) {
    return 'not-fracturable';
  }

  // A unique has the mods its definition gives, marked as the item has them.
  const bloodforged = rarity !== 'unique' && isBloodforged(known);

  if (bloodforged && mod.fractured !== true) {
    return 'not-fractured';
  }

  // "Desecrates a Rare Weapon or Quiver": a mod of the desecrated pool is kept off by its own rule before (not-on-base).
  if (desecrated && !itsOwn && rarity !== 'rare') {
    return 'not-rare';
  }

  // Every class a bone desecrates has one without a limit of level, so the class alone says it.
  if (desecrated && !itsOwn && data.bones?.some((bone) => boneFits(base, bone)) === false) {
    return 'not-on-base';
  }

  // A bone desecrates an item without a desecrated mod; Omen of Putrefaction's up to six corrupt it.
  return (mod.crafted === true && kept.filter((other) => other.crafted === true).length >= crafted) ||
    (desecrated && !itsOwn && !corrupted && kept.some((other) => desecratedOn(data, other, data.mods[other.id]!))) ||
    // "An item may only have a single Bloodmark."
    (bloodforged && kept.some((other) => isBloodforged(data.mods[other.id]!)))
    ? 'limit'
    : null;
}

/** Why an explicit does not go on the item after those kept, or `null`: the game's rules of mods, in order. */
function explicitProblem(
  data: AssembleData,
  base: CoreBase,
  rules: ExplicitRules,
  kept: readonly ExplicitMod[],
  mod: ExplicitMod,
): ItemPartProblem | null {
  const { rarity, limits, itemLevel, sanctified, base: name, tags } = rules;
  const known = own(data.mods, mod.id);

  if (known === undefined) {
    return 'unknown';
  }

  if (known.generationType !== 'Prefix' && known.generationType !== 'Suffix') {
    return 'not-affix';
  }

  // The mods kept are known: a mod is kept only after this check. On Fists of Stone each counts as what it was.
  const have = kept.map((other) => countedMod(data.mods, data.mods[other.id]!));
  const counted = countedMod(data.mods, known);

  if (kept.some((other) => other.id === mod.id)) {
    return 'duplicate';
  }

  const item = { modDomain: base.modDomain ?? null, modDomainId: base.modDomainId ?? null, tags, itemClass: base.itemClass, base: name };

  if (!goesOn(item, mod.id, known, data.modSources, rarity, bonesOf(data, base, itemLevel))) {
    return 'not-on-base';
  }

  const marked = markProblem(data, base, rules, kept, mod, known);

  if (marked !== null) {
    return marked;
  }

  if (!levelLets(item, mod, known, itemLevel, data.modSources)) {
    return 'item-level';
  }

  if (have.some((other) => other.families.some((family) => counted.families.includes(family)))) {
    return 'family';
  }

  if (kept.length >= (limits.total ?? Infinity) || have.filter((other) => other.generationType === counted.generationType).length >= limits[AFFIX_TYPES[counted.generationType as keyof typeof AFFIX_TYPES]]) {
    return 'limit';
  }

  return valuesProblem(mod.values, rangesOf(known, undefined, sanctified));
}

/** The explicits as given, each kept where it goes on the item after those before it. */
function baseExplicits(data: Assembly, base: CoreBase, rules: ExplicitRules, given: readonly ExplicitMod[], problems: ItemProblem[]): ExplicitMod[] {
  return given.reduce<ExplicitMod[]>((kept, mod, index) => {
    const problem = explicitProblem(data, base, rules, kept, mod);

    return reported(data, problem === null ? null : { part: 'explicit', index, id: mod.id, problem }, problems) ? kept : [...kept, mod];
  }, []);
}

/**
 * The problems of the explicits of a base's item that go on, or go on above the item level, only by a tag the augments
 * given for its sockets add, or only in a slot they allow ("+1 Suffix Modifier allowed", "1 additional Crafted Modifier"), where the item made does not keep the augment: one its socket did not let in, or one Cadigan's Epiphany destroyed.
 */
function unheldExplicits(data: AssembleData, base: CoreBase, item: ItemInstance, given: readonly ItemMod[]): ItemProblem[] {
  const bones = bonesOf(data, base, item.itemLevel);
  const on = { modDomain: base.modDomain ?? null, modDomainId: base.modDomainId ?? null, tags: itemTags(data, item), itemClass: base.itemClass, base: item.base };

  // A unique's mods are not checked so: the rarity is an affix rarity.
  const limits = affixLimits(data, item, item.rarity as AffixRarity);
  const most = craftedLimit(data, item);
  const taken = { prefixes: 0, suffixes: 0, crafted: 0 };

  return (item.explicits ?? []).flatMap((mod: ExplicitMod): ItemProblem[] => {
    // A mod kept is known, and an affix.
    const known = data.mods[mod.id]!;
    const type = AFFIX_TYPES[countedMod(data.mods, known).generationType as keyof typeof AFFIX_TYPES];

    taken[type] += 1;
    taken.crafted += Number(mod.crafted === true);

    const problem = !goesOn(on, mod.id, known, data.modSources, item.rarity as AffixRarity, bones)
      ? 'not-on-base'
      : levelLets(on, mod, known, item.itemLevel, data.modSources)
        ? taken[type] > limits[type] || (mod.crafted === true && taken.crafted > most)
          ? 'limit'
          : null
        : 'item-level';

    return problem === null ? [] : [{ part: 'explicit', index: given.indexOf(mod), id: mod.id, problem }];
  });
}

/** A unique's mods of one kind: its definition's at the values and with the marks given where they fit its line, else at the top of its range. */
function uniqueMods(
  data: Assembly,
  part: 'implicit' | 'explicit',
  lines: readonly UniqueModLine[],
  made: readonly ItemMod[],
  given: readonly ItemMod[],
  sanctified: boolean,
  marked: (kept: readonly ExplicitMod[], mod: ExplicitMod) => ItemPartProblem | null,
  problems: ItemProblem[],
): ExplicitMod[] {
  const fitting = given.reduce<ExplicitMod[]>((kept, mod, index) => {
    const line = lines.find((each) => each.id === mod.id);

    // Read with the unique's own mods, once those are known.
    if (part === 'explicit' && line === undefined && isVaalMod(data, mod.id)) {
      return kept;
    }

    const problem = line === undefined ? 'not-in-definition' : (marked(kept, mod) ?? valuesProblem(mod.values, rangesFor(rangesOf(data.mods[mod.id]!, line, sanctified), data.mods[mod.id]!, mod.values)));

    return reported(data, problem === null ? null : { part, index, id: mod.id, problem }, problems) ? kept : [...kept, mod];
  }, []);

  return made.map((mod) => {
    const value = fitting.find((each) => each.id === mod.id);

    return value ?? mod;
  });
}

/**
 * A unique's explicits with the Vaal unique modifiers given among them, each in the place of one of its own the parts
 * leave out, in order (Soul Tether's second line, where its Intelligence was), one more than those at the end.
 */
function withVaalMods(
  data: Assembly,
  parts: ItemParts & { unique: string; base: string },
  ofOwn: readonly ExplicitMod[],
  marked: (kept: readonly ExplicitMod[], mod: ExplicitMod) => ItemPartProblem | null,
  problems: ItemProblem[],
): ExplicitMod[] {
  const given = parts.explicits ?? [];
  const isOwn = ({ id }: ItemMod): boolean => ofOwn.some((mod) => mod.id === id);
  const vaal = given.flatMap((mod, index) => (isVaalMod(data, mod.id) && !isOwn(mod) ? [{ mod, index }] : []));

  if (vaal.length === 0) {
    return [...ofOwn];
  }

  const found = vaalModProblems(data, parts, vaal.map(({ mod }) => mod));
  const left = vaal.reduce<ExplicitMod[]>((kept, { mod, index }, at) => {
    const problem = found[at] ?? marked([...ofOwn, ...kept], mod) ?? valuesProblem(mod.values, rangesOf(data.mods[mod.id]!, undefined, false));

    return reported(data, problem === null ? null : { part: 'explicit', index, id: mod.id, problem }, problems) ? kept : [...kept, mod];
  }, []);
  const replaced = found.filter((problem) => problem === null).length;

  // With none that goes on, its own left out are at the top of their rolls, as without one.
  if (replaced > 0) {
    problems.push(...notReplaced(ofOwn, given, replaced).map(({ id }): ItemProblem => ({ part: 'explicit', id, problem: 'missing' })));
  }

  // Taken one by one into the places left, the rest at the end.
  return [...ofOwn.flatMap((mod) => (given.some(({ id }) => id === mod.id) ? [mod] : left.splice(0, 1))), ...left];
}

/** A unique from its definition at the picks it has, its mods at the values given; null where it has no definition. */
function assembleUnique(data: Assembly, parts: ItemParts & { unique: string }, problems: ItemProblem[]): ItemInstance {
  const natural = uniqueDefinition(data, parts.unique);

  if (natural === undefined || own(data.items, parts.unique) === undefined) {
    throw new ItemPartsError([{ part: 'unique', id: parts.unique, problem: 'unknown' }]);
  }

  // A definition that does not fit the data makes no item: checkUniqueDefinitions says why.
  if (checkUniqueDefinitions(data, [natural]).length > 0) {
    throw new ItemPartsError([{ part: 'unique', id: parts.unique, problem: 'definition' }]);
  }

  // Gloves on Fists of Stone are the unique as transformed.
  const definition = itemDefinition(data, { unique: parts.unique, base: parts.base ?? natural.base })!;
  const picks = Object.fromEntries(
    Object.entries(parts.picks ?? {}).filter(([choice, option]) => {
      const fits = (definition.choices ?? []).some(({ id, options }) => id === choice && options.some((offered) => offered.id === option));

      if (!fits) {
        problems.push({ part: 'pick', id: `${choice}:${option}`, problem: 'unknown' });
      }

      return fits;
    }),
  );
  const made = uniqueOf(data, definition, picks);
  const lines = uniqueLines(definition, made.picks);

  if (parts.base !== undefined && parts.base !== made.base) {
    problems.push({ part: 'base', id: parts.base, problem: 'unique-base' });
  }

  if (parts.baseVariant !== undefined && parts.baseVariant !== made.baseVariant) {
    problems.push({ part: 'baseVariant', id: parts.baseVariant, problem: 'unique-base' });
  }

  if (parts.rarity !== undefined && parts.rarity !== 'unique') {
    problems.push({ part: 'rarity', id: parts.rarity, problem: 'not-on-base' });
  }

  const sanctified = parts.sanctified === true;
  const base = itemBase(data, made)!;
  const rules = { rarity: 'unique', corrupted: parts.corrupted === true, crafted: craftedLimit(data, made) } as const;
  const marked = (kept: readonly ExplicitMod[], mod: ExplicitMod) => markProblem(data, base, rules, kept, mod, data.mods[mod.id]!);
  const implicits = uniqueMods(data, 'implicit', lines.implicits, made.implicits ?? [], parts.implicits ?? [], sanctified, (_, mod) => (isMarked(mod) ? 'not-explicit' : null), problems);
  const ofOwn = uniqueMods(
    data, 'explicit', lines.explicits, made.explicits ?? [], parts.explicits ?? [], sanctified,
    marked, problems,
  );
  const explicits = withVaalMods(data, { ...parts, base: definition.base }, ofOwn, marked, problems);
  const rest: ItemInstance = { ...made };

  delete rest.implicits;
  delete rest.explicits;

  return { ...rest, ...(implicits.length > 0 && { implicits }), ...(explicits.length > 0 && { explicits }) };
}

/** The row of the base given, `null` for the base itself; one only a unique is on reported, and read on. */
function variantOf(base: CoreBase, parts: ItemParts, problems: ItemProblem[]): CoreBaseVariant | null {
  if (parts.baseVariant === undefined) {
    return null;
  }

  const variant = base.baseVariants?.find(({ id }) => id === parts.baseVariant);

  if (variant === undefined) {
    // No row to read the rest of the parts against, as for a base the data does not have.
    throw new ItemPartsError([{ part: 'baseVariant', id: parts.baseVariant, problem: 'unknown' }]);
  }

  if (variant.uniqueOnly === true) {
    problems.push({ part: 'baseVariant', id: parts.baseVariant, problem: 'not-on-base' });
  }

  return variant;
}

/** A base (or the row of it given) at its rarity with the mods that go on it. */
function assembleBase(data: Assembly, parts: ItemParts, problems: ItemProblem[]): ItemInstance {
  const entry = parts.base === undefined ? undefined : own(data.items, parts.base);

  if (entry === undefined) {
    throw new ItemPartsError([{ part: 'base', ...(parts.base !== undefined && { id: parts.base }), problem: 'unknown' }]);
  }

  const variant = variantOf(entry, parts, problems);
  const base = variant ?? entry;

  const sanctified = parts.sanctified === true;
  // The implicits' problems come after the rarity's, as the parts are read.
  const implicitProblems: ItemProblem[] = [];
  const implicits = baseImplicits(data, base, parts.implicits ?? [], sanctified, implicitProblems);
  // What the affix limits read: the base (its row), its implicits kept, the explicits and the augments given.
  const draft: ItemInstance & { explicits: readonly ItemMod[] } = {
    base: parts.base!,
    ...(variant !== null && { baseVariant: variant.id }),
    rarity: 'normal',
    sockets: parts.sockets ?? [],
    implicits,
    explicits: parts.explicits ?? [],
    ...(parts.corrupted === true && { corrupted: true }),
  };

  const rarities = base.rarities ?? null;
  const asked = parts.rarity ?? rarityOf(data, draft);
  const rarity: AffixRarity = asked === 'unique' || (rarities !== null && !rarities.includes(asked)) ? 'normal' : asked;

  if (rarity !== asked) {
    problems.push({ part: 'rarity', id: asked, problem: 'not-on-base' });
  }

  problems.push(...implicitProblems);

  // A warping rune in a socket gives the item a tag its mods may need: a body armour's Soul mods.
  const tags = itemTags(data, draft);
  const limits = affixLimits(data, draft, rarity);
  const rules = { rarity, limits, crafted: craftedLimit(data, draft), itemLevel: parts.itemLevel, sanctified, corrupted: parts.corrupted === true, base: parts.base!, tags };
  const explicits = baseExplicits(data, base, rules, parts.explicits ?? [], problems);

  // As many sockets as the row rolls at most, as newItem gives the base's.
  const made: ItemInstance = variant === null ? newItem(data, parts.base!, rarity) : withSockets({ base: parts.base!, baseVariant: variant.id, rarity, sockets: [] }, variant.maxSockets ?? 0);

  return { ...made, ...(implicits.length > 0 && { implicits }), ...(explicits.length > 0 && { explicits }) };
}

/** The item with as many sockets as given and the augments in them, each where it goes; past its sockets reported. */
function withAssembledSockets(data: AssembleData, item: ItemInstance, parts: ItemParts, problems: ItemProblem[]): ItemInstance {
  const limit = socketLimit(data, item);
  // None given: as many as it may have, all empty.
  const given = parts.sockets ?? Array.from({ length: Math.min(item.sockets.length, limit) }, () => null);

  given.slice(limit).forEach((name, at) => problems.push({ part: 'socket', index: limit + at, ...(name !== null && { id: name }), problem: 'limit' }));

  return given.slice(0, limit).reduce<ItemInstance>(
    (made, name, index) => {
      if (name === null) {
        return made;
      }

      const problem = heldProblem(data, made, index, name);

      if (problem !== null) {
        problems.push({ part: 'socket', index, id: name, problem });

        return made;
      }

      return put(data, made, index, name);
    },
    withSockets(item, Math.min(given.length, limit)),
  );
}

/** The item with its jewel sockets and the jewels in them, each put together and where it goes; past them reported. */
function withAssembledJewels(data: Assembly, item: ItemInstance, parts: ItemParts, problems: ItemProblem[]): ItemInstance {
  const limit = jewelSocketLimit(data, item);
  const given = parts.jewels ?? [];

  given.slice(limit).forEach((_, at) => problems.push({ part: 'jewel', index: limit + at, problem: 'no-socket' }));

  return given.slice(0, limit).reduce<ItemInstance>((made, jewelParts, index) => {
    if (jewelParts === null) {
      return made;
    }

    let jewel: ItemInstance;

    try {
      jewel = assembleItem(data, jewelParts, data);
    } catch (error) {
      // Anything else is no problem of the parts: data the jewel's rules cannot be read in.
      if (!(error instanceof ItemPartsError)) {
        throw error;
      }

      // A jewel that is no valid item: its problems with the socket's, the rest of the item read on.
      problems.push({ part: 'jewel', index, problem: 'jewel', problems: error.problems });

      return made;
    }

    const problem = jewelProblem(data, made, index, jewel);

    if (problem !== null) {
      problems.push({ part: 'jewel', index, problem });
    }

    return problem !== null ? made : putJewel(made, index, jewel);
  }, withJewelSockets(item, limit));
}

/**
 * The item the parts make, one the game can have, or an error that says why the parts make none. A unique comes from
 * its definition (`data.uniques`) at its picks, its mods at the values given (each one of its definition's lines,
 * within its range). A base takes the rarity given, else the one its explicits fit; its implicits are the base's own
 * within their rolls, its explicits go on in order, each after those before it by mod-extractor's rules (a prefix or a
 * suffix, in the base's domain and spawn weights, within the item level, no family taken, a slot of its kind left at
 * the rarity, its values within its rolls); its quality within `qualityLimit`, of a kind its class takes, `exceptional` where the base can be one,
 * `corrupted` where the base can be, `twiceCorrupted` where a corrupted one can be again, `sanctified` on a rare item; its enchantments a corruption's that rolls on the
 * base, on a corrupted item, or instilled notables;
 * its sockets as many as given (to `socketLimit`), each augment where `socketProblem` lets it in; its jewel sockets with
 * the jewels, each put together the same way and checked by `jewelProblem`. An item a player has may hold a value from
 * before the game changed its mod's roll: `onLegacyValue` keeps it.
 *
 * @throws {ItemPartsError} With every problem of the parts, once all are read: an unknown base, unique, mod or pick, a
 * definition that does not fit the data, a rarity the base or the mods do not have, a mod that does not go on the item,
 * a value outside its roll, an item level outside 1 to 100, a quality past the item's, corrupted
 * on a base that cannot be, twice corrupted on one that cannot be or is not corrupted, sanctified on an item that is not rare, an enchantment that is none or does not go on the item, an augment that destroyed its
 * sockets and makes no jewel socket on the base, a socket past its sockets, an augment or a jewel that does not go in its
 * socket, a jewel that is no valid item (its own problems with it).
 * @throws {Error} For data the rules cannot be read in, no problem of the parts: an item with mods and no `data.mods`, a
 * "You can only Socket ... Jewels" stat naming a jewel no base of the data is (`jewelsTaken`).
 */
export function assembleItem(given: AssembleData, parts: ItemParts, { onLegacyValue }: AssembleOptions = {}): ItemInstance {
  const data: Assembly = onLegacyValue === undefined ? given : { ...given, onLegacyValue };
  // What makes the parts no item the game can have: thrown together, once every part is read.
  const invalid: ItemProblem[] = [];
  const made = parts.unique !== undefined ? assembleUnique(data, { ...parts, unique: parts.unique }, invalid) : assembleBase(data, parts, invalid);
  // The base, or its row, was read above.
  const base = itemBase(data, made)!;
  const canBeExceptional = (base.socketCap ?? 0) > (base.maxSockets ?? 0);

  if (parts.exceptional === true && !canBeExceptional) {
    invalid.push({ part: 'exceptional', problem: 'not-on-base' });
  }

  if (parts.corrupted === true && base.canBeCorrupted === false) {
    invalid.push({ part: 'corrupted', problem: 'not-on-base' });
  }

  if (parts.twiceCorrupted === true && (parts.corrupted !== true || base.canBeTwiceCorrupted === false)) {
    invalid.push({ part: 'twiceCorrupted', problem: base.canBeTwiceCorrupted === false ? 'not-on-base' : 'not-corrupted' });
  }

  // The one way to sanctify (`CurrencyItems`, Omen of Sanctification): "your next Divine Orb used on a Rare item will
  // Sanctify it".
  if (parts.sanctified === true && made.rarity !== 'rare') {
    invalid.push({ part: 'sanctified', problem: 'not-rare' });
  }

  if (parts.foil === true && made.unique === undefined) {
    invalid.push({ part: 'foil', problem: 'not-unique' });
  }

  if (parts.itemLevel !== undefined && !(Number.isInteger(parts.itemLevel) && parts.itemLevel >= 1 && parts.itemLevel <= MAX_ITEM_LEVEL)) {
    invalid.push({ part: 'itemLevel', problem: 'range' });
  }

  if (parts.socketsDestroyedBy !== undefined) {
    const destroyer = own(data.augments, parts.socketsDestroyedBy);
    const problem = destroyer === undefined ? 'unknown' : jewelSocketsMade(base, destroyer, itemAugmentSlots(data, made, destroyer)) === 0 ? 'not-on-base' : null;

    if (problem !== null) {
      invalid.push({ part: 'socketsDestroyedBy', id: parts.socketsDestroyedBy, problem });
    }
  }

  const enchants = assembledEnchants(data, base, made, parts, invalid);
  const flagged: ItemInstance = {
    ...made,
    ...(enchants.length > 0 && { enchants }),
    ...(parts.itemLevel !== undefined && { itemLevel: parts.itemLevel }),
    ...(parts.corrupted === true && { corrupted: true }),
    ...(parts.twiceCorrupted === true && { twiceCorrupted: true }),
    ...(parts.sanctified === true && { sanctified: true }),
    ...(parts.mirrored === true && { mirrored: true }),
    ...(parts.hinekorasLock === true && { hinekorasLock: true }),
    ...(parts.foil === true && { foil: true }),
    ...(parts.exceptional === true && canBeExceptional && { exceptional: true }),
    ...(parts.socketsDestroyedBy !== undefined && { socketsDestroyedBy: parts.socketsDestroyedBy }),
  };
  const quality = parts.quality ?? 0;
  // With the augments given: Legacy of Serle's Grit sets a mace's maximum quality.
  const most = qualityLimit(data, { ...flagged, sockets: parts.sockets ?? [] });

  if (quality < 0 || quality > most) {
    invalid.push({ part: 'quality', problem: 'limit' });
  }

  if (parts.qualityType !== undefined) {
    const type = own(data.qualityTypes ?? {}, parts.qualityType);
    const problem = type === undefined ? 'unknown' : base.itemClass === null || !type.itemClasses.includes(base.itemClass) ? 'not-on-base' : quality > 0 ? null : 'limit';

    if (problem !== null) {
      invalid.push({ part: 'qualityType', id: parts.qualityType, problem });
    }
  }

  const qualified: ItemInstance = quality > 0 ? { ...flagged, quality, ...(parts.qualityType !== undefined && { qualityType: parts.qualityType }) } : flagged;
  const item = withAssembledJewels(data, withAssembledSockets(data, qualified, parts, invalid), parts, invalid);

  // Read off the item made: a Raven-Touched Shard in its socket lets a helmet be instilled.
  if ((item.enchants ?? []).some(({ id }) => isInstilled(data, id))) {
    const { instilled } = enchantLimits(data, item);
    const given = parts.enchants!.flatMap(({ id }, index) => (isInstilled(data, id) ? [{ id, index }] : []));

    invalid.push(...given.slice(instilled).map(({ id, index }): ItemProblem => ({ part: 'enchant', index, id, problem: instilled === 0 ? 'not-on-base' : 'limit' })));
  }

  if (parts.unique === undefined) {
    invalid.push(...unheldExplicits(data, base, item, parts.explicits ?? []));
  }

  if (invalid.length > 0) {
    throw new ItemPartsError(invalid);
  }

  return item;
}
