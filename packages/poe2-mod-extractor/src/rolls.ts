/**
 * Where a mod can roll and the tier the game shows for it, from mod data and an item alone: nothing here reads a file,
 * so a browser imports it as `@poe2-toolkit/mod-extractor/rolls`.
 */

/** What {@link canRoll} reads of an item: item-extractor's `Item` fits. */
export interface RollItem {
  modDomain: string | null;
  /**
   * Its domain's number (item-extractor's `modDomainId`, `BaseItemTypes.ModDomain`): what {@link canRoll} matches where
   * the mod has one too, as a domain without a name (a waystone's, 6) has no name to match. By `modDomain` without it.
   */
  modDomainId?: number | null;
  tags: readonly string[];
  /** Its item class (`ItemClasses.Id`): what a {@link ModSource} names. */
  itemClass?: string | null;
  /** Its base's id (item-extractor's key): what a {@link ModSource} of certain bases names. Without it, none of those fits. */
  base?: string;
}

/** What {@link canRoll} and {@link gameTier} read of a mod: this package's `Mod` fits. */
export interface RollMod {
  domain: string;
  /** Its domain's number (this package's `domainId`, `Mods.Domain`): see {@link RollItem.modDomainId}. */
  domainId?: number | null;
  generationType: string;
  group: string | null;
  level: number;
  /** The lowest item level it goes on an item at (this package's `spawnLevel`), where not {@link RollMod.level}: see {@link spawnLevel}. */
  spawnLevel?: number;
  /** The tier by the id's ladder, which breaks a tie of levels. */
  tier: number | null;
  spawnWeights: readonly { tag: string; weight: number }[];
  /** The item classes an essence puts it on (this package's `essenceItemClasses`), whatever its spawn weights. */
  essenceItemClasses?: readonly string[];
  /** On a modifier of Fists of Stone, the ordinary one it takes the place of (this package's `transformedFrom`): see {@link countedMod}. */
  transformedFrom?: string | null;
}

/**
 * The weight a mod rolls with on an item: that of the first of its spawn weights whose tag the item has (`default`
 * every item has), 0 when none matches. The game's chance of a mod is its weight over the sum of the weights of every
 * mod that can roll there. For a pick among {@link addableMods} take {@link rollWeight}, which is 0 for a mod that does not
 * roll there at the item's level.
 */
export function spawnWeight(item: Pick<RollItem, 'tags'>, mod: RollMod): number {
  return mod.spawnWeights.find((weight) => weight.tag === 'default' || item.tags.includes(weight.tag))?.weight ?? 0;
}

/**
 * The lowest item level a mod goes on an item at: its {@link RollMod.spawnLevel}, else its level. An abyss mod of level 65
 * is on a mace of item level 47 (seen on trade, 1.0.0.5.3): `Mods.SpawnLevel_Override` is 1 for it.
 */
export function spawnLevel(mod: Pick<RollMod, 'level' | 'spawnLevel'>): number {
  return mod.spawnLevel ?? mod.level;
}

/** Whether a mod's spawn weights let it roll on an item. */
function spawnsOn(item: Pick<RollItem, 'tags'>, mod: RollMod): boolean {
  return spawnWeight(item, mod) > 0;
}

/**
 * Whether a mod is of the item's domain: by number where both have one, else by name. A domain dat-schema leaves
 * unnamed (a waystone's 6, a relic's 8) has the number for a name on a mod and `null` on an item, which never match.
 */
function inDomain(item: Pick<RollItem, 'modDomain' | 'modDomainId'>, mod: Pick<RollMod, 'domain' | 'domainId'>): boolean {
  return item.modDomainId != null && mod.domainId != null ? mod.domainId === item.modDomainId : mod.domain === item.modDomain;
}

/**
 * Whether a mod can roll on an item: it is in the item's domain (by {@link RollItem.modDomainId} where both have the
 * number), and the first of its spawn weights whose tag the item has (`default` every item has) is above 0. GGG's own
 * first-match gate.
 */
export function canRoll(item: RollItem, mod: RollMod): boolean {
  return inDomain(item, mod) && spawnsOn(item, mod);
}

/** The stats of an amulet's instilled notables, whose value is the notable: `mod_granted_passive_hash`, `_2` to `_4`. */
const INSTILLED = /^mod_granted_passive_hash(_\d+)?$/;

/**
 * The corruption mods of another generation type (`Unique`), by the ids they share, as no table names them: the stronger
 * ones, Headhunter's own ("When stealing X, instead gain a random Shrine buff") and Glimpse of Chaos's.
 */
const OTHER_CORRUPTIONS = ['CorruptionUpgrade', 'HeadhunterCorruption', 'SpecialCorruption'];

/**
 * Which enchantment a mod is, `null` for none: `corruption` for one a corruption puts on an item (generation type
 * `Corrupted`) its upgraded version (`CorruptionUpgrade...`) or one of a unique's own (Headhunter's `HeadhunterCorruption...`, Glimpse of Chaos's
 * `SpecialCorruption...`), `instilled` for the notable an amulet is instilled with
 * (`GrantedPassive`, up to four): its one value is the notable's skill id.
 */
export function enchantmentKind(id: string, mod: Pick<RollMod, 'generationType'> & { rolls: readonly { stat: string }[] }): 'corruption' | 'instilled' | null {
  if (mod.generationType === 'Corrupted' || OTHER_CORRUPTIONS.some((start) => id.startsWith(start))) {
    return 'corruption';
  }

  return mod.rolls.some(({ stat }) => INSTILLED.test(stat)) ? 'instilled' : null;
}

/**
 * The upgraded corruptions of jewels, by the ids they share: an orb upgrades a jewel's too (Yugul's Orb of Sacrifice), but
 * the data has these in the gear's domain, not the jewels', weighing on anything.
 */
const JEWEL_CORRUPTION = 'CorruptionUpgradeJewel';

/** The item class of jewels. */
const JEWEL = 'Jewel';

/**
 * Whether a corruption's enchantment ({@link enchantmentKind} `corruption`) goes on an item: as {@link canRoll} says, but
 * a jewel's upgraded one goes on a jewel alone, whatever its domain, and one that weighs nothing anywhere, as half the
 * upgraded ones (currency alone puts them on), on an item with one of the tags it names, or on any of its domain where
 * it names none: the data does not say on what.
 */
export function canCorrupt(item: RollItem, id: string, mod: RollMod): boolean {
  if (id.startsWith(JEWEL_CORRUPTION)) {
    return item.itemClass === JEWEL;
  }

  if (mod.spawnWeights.some(({ weight }) => weight > 0)) {
    return canRoll(item, mod);
  }

  const named = mod.spawnWeights.filter(({ tag }) => tag !== 'default');

  return inDomain(item, mod) && (named.length === 0 || named.some(({ tag }) => item.tags.includes(tag)));
}

/** The desecrated mods' domain: `Mods.Domain` 28 (`domainId`), which dat-schema names `Unveiled` (`domain`). */
const DESECRATED_DOMAIN = { id: 28, name: 'Unveiled' } as const;

/**
 * Whether a mod is a desecrated one (domain 28, `Unveiled`, this package's `desecrated`): one the Well of Souls
 * reveals. By {@link RollMod.domainId} where the mod has it, else by name.
 */
export function isDesecrated(mod: Pick<RollMod, 'domain' | 'domainId'>): boolean {
  return mod.domainId != null ? mod.domainId === DESECRATED_DOMAIN.id : mod.domain === DESECRATED_DOMAIN.name;
}

/** The Bloodforged modifiers' domain: `Mods.Domain` 30 (`domainId`), which dat-schema names `Sentinel` (`domain`). */
const BLOODFORGED_DOMAIN = { id: 30, name: 'Sentinel' } as const;

/**
 * Whether a mod is a Bloodforged one ("of Blood", domain 30, this package's `bloodforged`): what a Bloodmark turns into
 * when its item is reforged. By {@link RollMod.domainId} where the mod has it, else by name.
 */
export function isBloodforged(mod: Pick<RollMod, 'domain' | 'domainId'>): boolean {
  return mod.domainId != null ? mod.domainId === BLOODFORGED_DOMAIN.id : mod.domain === BLOODFORGED_DOMAIN.name;
}

/**
 * Whether a Bloodmark puts a mod on an item: a Bloodforged mod ({@link isBloodforged}) where the first of its spawn
 * weights whose tag the item has is above 0, whatever the item's domain. It never rolls naturally: a Bloodvial puts a
 * Bloodmark in place of a suffix, and the Reforging Bench makes it such a mod. It is always fractured, and an item has
 * one at most ("An item may only have a single Bloodmark", `KeywordPopups` `Bloodmark`).
 */
export function canBloodforge(item: Pick<RollItem, 'tags'>, mod: RollMod): boolean {
  return isBloodforged(mod) && spawnsOn(item, mod);
}

/** The tag every Vaal unique modifier has (`Mods.ImplicitTags`), but for one: see {@link isVaalUnique}. */
const VAAL_UNIQUE = 'mutatedunique_vaal';

/**
 * Whether a mod is a Vaal unique modifier: one a Vaal Cultivation Orb puts on a corrupted Vaal unique in place of its own,
 * and the one of Fists of Stone it turns into. By its tag (this package's `tagIds`), so `false` without them.
 * `UniqueMutatedGlobalCorruptedSpellSkillLevel1` has none, though it is named as the others are: what the game makes of
 * it we have not seen.
 */
export function isVaalUnique({ tagIds }: { tagIds?: readonly string[] | undefined }): boolean {
  return tagIds?.includes(VAAL_UNIQUE) === true;
}

/**
 * Whether desecration puts a mod on an item: a desecrated mod (domain `Unveiled`) where the first of its spawn weights
 * whose tag the item has is above 0, as {@link canRoll} reads them, whatever the item's domain. It never rolls
 * naturally: an Abyssal bone puts it on, revealed at the Well of Souls. Its tags keep it to its items (none of the
 * desecrated mods weighs `default` above 0): an amulet's to amulets, a jewel's to jewels, a waystone's to waystones.
 * Given the item's rarity, only a rare one: the bones desecrate a rare item ("Desecrates a Rare Amulet, Ring or Belt").
 * Given a bone, only what that bone puts there: on an item of its classes, a mod of its lowest level or above, the item
 * read with the tag the bone gives it (an Altered Collarbone's `breach_desecration`, which the `GenesisTree*` mods need).
 */
export function canDesecrate(item: Pick<RollItem, 'tags' | 'itemClass'>, mod: RollMod, rarity?: AffixRarity, bone?: Bone): boolean {
  if (!isDesecrated(mod) || (rarity !== undefined && rarity !== 'rare')) {
    return false;
  }

  return bone === undefined
    ? spawnsOn(item, mod)
    : boneFits(item, bone) && mod.level >= (bone.minModLevel ?? 0) && spawnsOn({ tags: bone.tag === null ? item.tags : [...item.tags, bone.tag] }, mod);
}

/** An Abyssal bone, which desecrates a rare item (`AbyssBenchTicketTypes`): one of the bundle's `bones`. */
export interface Bone {
  /** `BaseItemTypes.Id` of the bone. */
  id: string;
  /** Its name, item-extractor's key: "Altered Collarbone". */
  name: string;
  /** The item classes it desecrates (`ItemClasses.Id`, item-extractor's `itemClass`). */
  itemClasses: string[];
  /** The highest item level it desecrates: 64 for a Gnawed one, `null` for no limit. */
  maxItemLevel: number | null;
  /**
   * The lowest level of a mod it puts on: 40 for an Ancient one, `null` for no limit. Read against {@link RollMod.level}:
   * the data does not say which level, and by {@link spawnLevel} (1) no Ancient bone would give an abyss mod.
   */
  minModLevel: number | null;
  /** The tag it gives the item while it desecrates it: `breach_desecration` for an Altered Collarbone, `null` for none. */
  tag: string | null;
}

/** Whether a bone desecrates an item: the item's class is one of its classes, and its level, where given, within the bone's. */
export function boneFits(item: Pick<RollItem, 'itemClass'>, bone: Bone, itemLevel?: number): boolean {
  return item.itemClass != null && bone.itemClasses.includes(item.itemClass) && (itemLevel === undefined || bone.maxItemLevel === null || itemLevel <= bone.maxItemLevel);
}

/**
 * A way a mod goes on items its spawn weights keep it off, which the game's data does not hold and an app supplies: a
 * mod seen on items on trade. Or an essence's, the Genesis Tree's, a Liquid Emotion's or a Martial Artist's Fists of
 * Stone's, which the data does hold ({@link essenceSources}, {@link genesisTreeSources}, {@link liquidEmotionSources},
 * {@link stonefistSources}). The toolkit ships none of the first: as a unique's definition, it is the app's.
 */
export interface ModSource {
  /** mod-extractor's id of the mod. */
  mod: string;
  /** The item classes it goes on (`ItemClasses.Id`, item-extractor's `itemClass`): "Gloves". */
  itemClasses: readonly string[];
  /** Only on an item that has one of these tags too (Runeforged gloves: `runeforged`); on any item of the classes without. */
  tags?: readonly string[];
  /** Only on an item of one of these bases too, by id (a Liquid Emotion's jewels); on any item of the classes without. */
  bases?: readonly string[];
  /** How it is known, for the reader: "essence", "trade listing", "Path of Building". */
  source: string;
}

/** Whether a source puts its mod on an item: the item's class is one of its classes, and it has one of its tags and is of one of its bases if it names any. */
export function sourceFits(item: Pick<RollItem, 'tags' | 'itemClass' | 'base'>, source: ModSource): boolean {
  return (
    item.itemClass != null &&
    source.itemClasses.includes(item.itemClass) &&
    (source.tags === undefined || source.tags.some((tag) => item.tags.includes(tag))) &&
    (source.bases === undefined || (item.base !== undefined && source.bases.includes(item.base)))
  );
}

/**
 * Whether a mod goes on an item: it rolls there ({@link canRoll}), desecration puts it there ({@link canDesecrate}, on a
 * rare item where `rarity` is given), a Bloodmark does ({@link canBloodforge}), or a source of it puts it there ({@link sourceFits}) and it is of the item's domain.
 * Given `bones`, a desecrated mod goes on only where one of them puts it: give those that fit the item's level
 * ({@link boneFits}). Without, by its spawn weights and the item's own tags alone.
 */
export function goesOn(item: RollItem, id: string, mod: RollMod, sources: readonly ModSource[] = [], rarity?: AffixRarity, bones?: readonly Bone[]): boolean {
  return (
    canRoll(item, mod) ||
    canBloodforge(item, mod) ||
    (bones === undefined ? canDesecrate(item, mod, rarity) : bones.some((bone) => canDesecrate(item, mod, rarity, bone))) ||
    sourced(item, id, mod, sources)
  );
}

/** Whether a source of the mod puts it on the item, where it is of the item's domain. */
function sourced(item: RollItem, id: string, mod: RollMod, sources: readonly ModSource[]): boolean {
  return inDomain(item, mod) && sources.some((source) => source.mod === id && sourceFits(item, source));
}

/**
 * Whether the item level lets a mod on: it is the mod's {@link spawnLevel} or above, or a source puts the mod there, which
 * asks no level: an essence's mod of level 72 is on an amulet of item level 32 (a player's, 1.0.0.5.3). No level given
 * lets every mod on.
 */
export function fitsItemLevel(item: RollItem, id: string, mod: RollMod, itemLevel?: number, sources: readonly ModSource[] = []): boolean {
  return itemLevel === undefined || spawnLevel(mod) <= itemLevel || sourced(item, id, mod, sources);
}

/**
 * The weight the game rolls a mod with on an item of that level: its {@link spawnWeight} where it rolls there
 * ({@link canRoll}) and its {@link spawnLevel} is within the level, else 0. What a weighted pick among
 * {@link addableMods} takes: those a bone or a source alone puts on are 0, and so is an essence's mod above the item level.
 */
export function rollWeight(item: RollItem, mod: RollMod, itemLevel?: number): number {
  return canRoll(item, mod) && (itemLevel === undefined || spawnLevel(mod) <= itemLevel) ? spawnWeight(item, mod) : 0;
}

/** What {@link essenceSources} reads of a mod: this package's `Mod` fits. */
export interface EssenceMod {
  essenceItemClasses?: readonly string[];
}

/**
 * The essences' sources of the mods: each mod an essence puts on items (`essenceItemClasses`) on the item classes it
 * goes on, `source` "essence". For {@link addableMods}'s `sources` beside an app's own; the game's data holds these.
 */
export function essenceSources(mods: Readonly<Record<string, EssenceMod>>): ModSource[] {
  return Object.entries(mods).flatMap(([mod, { essenceItemClasses }]) =>
    essenceItemClasses === undefined || essenceItemClasses.length === 0 ? [] : [{ mod, itemClasses: essenceItemClasses, source: 'essence' }],
  );
}

/** What {@link liquidEmotionSources} reads of a mod: this package's `Mod` fits. */
export interface LiquidEmotionMod {
  liquidEmotionBases?: readonly string[];
}

/**
 * The Liquid Emotions' sources of the mods: each mod one puts on jewels (`liquidEmotionBases`: "Removes a random modifier
 * and Augments a Rare Basic Jewel with a new guaranteed Crafted modifier") on the bases it goes on, `source` "liquid
 * emotion". They fit an item that gives its {@link RollItem.base}. For {@link addableMods}'s `sources`, as
 * {@link essenceSources}.
 */
export function liquidEmotionSources(mods: Readonly<Record<string, LiquidEmotionMod>>): ModSource[] {
  return Object.entries(mods).flatMap(([mod, { liquidEmotionBases }]) =>
    liquidEmotionBases === undefined ? [] : [{ mod, itemClasses: [JEWEL], bases: liquidEmotionBases, source: 'liquid emotion' }],
  );
}

/** The affixes an item grown on the Genesis Tree comes with: each a desecrated `GenesisTree...` mod's twin that is none. */
const GENESIS_TREE = /^GenesisTree\w+Crafted$/;

/** The items the tree grows with mods, by the tag that names them in those mods' spawn weights. */
const GENESIS_TREE_CLASSES: Readonly<Record<string, string>> = { ring: 'Ring', amulet: 'Amulet', belt: 'Belt' };

/**
 * The Genesis Tree's sources of the mods: each affix an item grown on it comes with (`GenesisTree...Crafted`) on the
 * class its spawn weights name, `source` "genesis tree". Every weight of theirs is 0, so by the weights alone they go
 * on nothing, though players' items have them. For {@link addableMods}'s `sources`, as {@link essenceSources}. A mod
 * that names no class of the tree's has none here, which {@link checkModSources} reports.
 */
export function genesisTreeSources(mods: Readonly<Record<string, Pick<RollMod, 'spawnWeights'>>>): ModSource[] {
  return Object.entries(mods).flatMap(([mod, { spawnWeights }]) =>
    GENESIS_TREE.test(mod)
      ? [{ mod, itemClasses: spawnWeights.flatMap(({ tag }) => (Object.hasOwn(GENESIS_TREE_CLASSES, tag) ? [GENESIS_TREE_CLASSES[tag]!] : [])), source: 'genesis tree' }]
      : [],
  );
}

/** What {@link stonefistSources} reads of a mod: this package's `Mod` fits. */
export interface TransformedMod {
  generationType: string;
  transformedFrom?: string | null;
}

/** The bases a Martial Artist's gloves turn into, by id: Fists of Stone, Runeforged gloves into Runeforged Fists of Stone. */
const FISTS_OF_STONE = ['Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancy', 'Metadata/Items/Armours/Gloves/FourGlovesDexIntAscendancyVerisium'];

const isAffix = (mod: TransformedMod | undefined): boolean => mod?.generationType === 'Prefix' || mod?.generationType === 'Suffix';

/**
 * Way of the Stonefist's sources of the mods: each modifier an affix of gloves turns into (`transformedFrom`) on the bases
 * they turn into, `source` "way of the stonefist". Every weight of theirs is 0, and no other gloves have them. A
 * unique's are its definition's. For {@link addableMods}'s `sources`, as {@link essenceSources}, and as
 * {@link liquidEmotionSources} they fit an item that gives its {@link RollItem.base}.
 */
export function stonefistSources(mods: Readonly<Record<string, TransformedMod>>): ModSource[] {
  return Object.entries(mods).flatMap(([mod, entry]) =>
    isAffix(entry) && typeof entry.transformedFrom === 'string' && isAffix(mods[entry.transformedFrom])
      ? [{ mod, itemClasses: ['Gloves'], bases: FISTS_OF_STONE, source: 'way of the stonefist' }]
      : [],
  );
}

/** Why a source does not fit the data. */
export type ModSourceProblem =
  /** mod-extractor's data has no mod of that id. */
  | 'unknown-mod'
  /** The mod is not a prefix or a suffix: no item takes it as an affix. */
  | 'not-affix'
  /** It names no item class. */
  | 'no-item-class';

/** A problem of a source: the mod it names, what, and the source it is in. */
export interface ModSourceIssue {
  mod: string;
  problem: ModSourceProblem;
  source: string;
}

/**
 * What does not fit the data in the sources an app supplies, each problem reported, none thrown: a mod the data does
 * not have, one that is no prefix or suffix, a source of no item class. Empty when every source fits.
 */
export function checkModSources(mods: Readonly<Record<string, Pick<RollMod, 'generationType'>>>, sources: readonly ModSource[]): ModSourceIssue[] {
  return sources.flatMap(({ mod, itemClasses, source }): ModSourceIssue[] => {
    const known = Object.hasOwn(mods, mod) ? mods[mod]! : undefined;
    const problem: ModSourceProblem | null =
      known === undefined
        ? 'unknown-mod'
        : known.generationType !== 'Prefix' && known.generationType !== 'Suffix'
          ? 'not-affix'
          : itemClasses.length === 0
            ? 'no-item-class'
            : null;

    return problem === null ? [] : [{ mod, problem, source }];
  });
}

/** The ids of each `group, domain, generationType`, kept per mod data. */
const SIBLINGS = new WeakMap<object, Map<string, string[]>>();

const siblingKey = (mod: RollMod): string => `${mod.group}\u0000${mod.domain}\u0000${mod.generationType}`;

function siblingsOf(mods: Readonly<Record<string, RollMod>>, mod: RollMod): string[] {
  let byKey = SIBLINGS.get(mods);

  if (byKey === undefined) {
    byKey = new Map();

    for (const [id, entry] of Object.entries(mods)) {
      if (entry.group !== null) {
        const key = siblingKey(entry);

        byKey.set(key, [...(byKey.get(key) ?? []), id]);
      }
    }

    SIBLINGS.set(mods, byKey);
  }

  // `mod` is one of `mods` with a group, so its key is there.
  return byKey.get(siblingKey(mod))!;
}

/** Whether `a` ranks above `b` in the game's tiers: a higher level, then a higher tier of the id's ladder. */
const ranksAbove = (a: RollMod, b: RollMod): boolean => a.level > b.level || (a.level === b.level && (a.tier ?? 0) > (b.tier ?? 0));

/**
 * The tier the game's advanced tooltip (Alt) shows for a mod on an item, T1 the best: its place by level, highest
 * first, among the mods of its group, domain and generation type whose spawn weights let them roll on this item.
 * "+11(10-14) to maximum Mana" is T11 on a wand, where eleven mana prefixes can roll; the same mod's
 * {@link RollMod.tier} counts from the lowest. The item's domain is not asked: the mod is on the item already, and a
 * desecrated one (domain `Unveiled`) sits on an item of the `Item` domain, T1 of its own ladder as the game shows it.
 * Given the bones, a desecrated mod is counted with the tags those of the item's class give it: a `GenesisTree*` mod on a
 * ring needs the Altered Collarbone's. A mod an essence puts on items of the class (`itemClass`) is counted among those that
 * roll there too: T1 for nearly all, as the game shows "+2 to Level of all Attack Skills". `null` for a mod not in `mods`,
 * without a group, or whose spawn weights keep it off the item otherwise.
 */
export function gameTier(
  item: Pick<RollItem, 'tags' | 'itemClass'>,
  mods: Readonly<Record<string, RollMod>>,
  id: string,
  bones: readonly Pick<Bone, 'itemClasses' | 'tag'>[] = [],
): number | null {
  // Own keys only: an id like "constructor" must not find the object's prototype.
  const mod = Object.hasOwn(mods, id) ? mods[id]! : undefined;

  if (mod === undefined || mod.group === null) {
    return null;
  }

  const given = isDesecrated(mod) ? bones.flatMap(({ itemClasses, tag }) => (tag !== null && item.itemClass != null && itemClasses.includes(item.itemClass) ? [tag] : [])) : [];
  const read = { tags: [...item.tags, ...given] };

  const byEssence = item.itemClass != null && (mod.essenceItemClasses ?? []).includes(item.itemClass);

  if (!spawnsOn(read, mod) && !byEssence) {
    return null;
  }

  return 1 + siblingsOf(mods, mod).filter((other) => ranksAbove(mods[other]!, mod) && spawnsOn(read, mods[other]!)).length;
}

/** The mods {@link gameTier} counts over, with only what it reads: see {@link modLadders}. */
export type ModLadders = Record<string, RollMod>;

/**
 * The rungs of every ladder, for {@link gameTier} in place of the whole mod data: each mod with a group that some item
 * can roll (a spawn weight above 0) or an essence puts on one, with only its domain, generation type, group, level, tier,
 * spawn weights and the essence's item classes. A
 * sixth of the data's size (patch 1.0.0.3.3: 5805 of 18697 mods, 1.4 MB, 81 KB gzipped), for a page that shows tiers
 * without loading every mod. A mod no item can roll has no tier anyway.
 */
export function modLadders(mods: Readonly<Record<string, RollMod>>): ModLadders {
  return Object.fromEntries(
    Object.entries(mods)
      .filter(([, mod]) => mod.group !== null && (mod.essenceItemClasses !== undefined || mod.spawnWeights.some((weight) => weight.weight > 0)))
      .map(([id, { domain, generationType, group, level, tier, spawnWeights, essenceItemClasses }]) => [
        id,
        { domain, generationType, group, level, tier, spawnWeights, ...(essenceItemClasses !== undefined && { essenceItemClasses }) },
      ]),
  );
}

/** An item's rarity, as far as its affixes go. */
export type AffixRarity = 'normal' | 'magic' | 'rare';

/** The most prefixes and suffixes an item carries, and the most of both together where that is fewer than their sum. */
export interface AffixLimits {
  prefixes: number;
  suffixes: number;
  total?: number;
}

/**
 * The most prefixes and the most suffixes an item of each rarity carries: `Rarity.MaxPrefix` and `MaxSuffix`, kept here for
 * a browser, which reads no table (a test holds them to it).
 */
export const AFFIX_LIMITS: Readonly<Record<AffixRarity, { prefixes: number; suffixes: number }>> = {
  normal: { prefixes: 0, suffixes: 0 },
  magic: { prefixes: 1, suffixes: 1 },
  rare: { prefixes: 3, suffixes: 3 },
};

/**
 * How many mods an item of each rarity is made with: `Rarity.MinMods` and `MaxMods`, held to the table as
 * {@link AFFIX_LIMITS}. No table found says how often a rare gets 4, 5 or 6.
 */
export const MOD_COUNTS: Readonly<Record<AffixRarity, { min: number; max: number }>> = {
  normal: { min: 0, max: 0 },
  magic: { min: 1, max: 2 },
  rare: { min: 4, max: 6 },
};

/** What {@link addableMods} reads of a mod beyond {@link RollMod}: this package's `Mod` fits. */
export interface AffixMod extends RollMod {
  /** Mods sharing a family never roll together. */
  families: readonly string[];
}

/**
 * A mod as an item's prefixes, suffixes, families and desecrated mods count it: one of Fists of Stone as the ordinary one
 * it was on the gloves (`transformedFrom`), where the data has that. Two mods of two families may turn into two of one
 * there, and a desecrated one is of the ordinary domain. Any other mod as it is.
 */
export function countedMod<M extends AffixMod>(mods: Readonly<Record<string, AffixMod>>, mod: M): M {
  const { transformedFrom } = mod;

  if (typeof transformedFrom !== 'string' || !Object.hasOwn(mods, transformedFrom)) {
    return mod;
  }

  const { generationType, families, domain, domainId = null } = mods[transformedFrom]!;

  return { ...mod, generationType, families, domain, domainId };
}

export interface AddableOptions {
  rarity: AffixRarity;
  /** The item level: a mod of a higher {@link spawnLevel} goes on by a source alone ({@link fitsItemLevel}). No limit without it. */
  itemLevel?: number;
  /** The most prefixes and suffixes, in place of {@link AFFIX_LIMITS} for the rarity. A `total` closes both once reached. */
  limits?: AffixLimits;
  /**
   * The ways mods go on items their spawn weights keep them off ({@link ModSource}): an app's, an essence's
   * ({@link essenceSources}). A mod only a source puts there has no {@link rollWeight}, so {@link rollMods} never rolls it.
   */
  sources?: readonly ModSource[];
  /**
   * The bones that may desecrate the item (the bundle's `bones`, or the one used): a desecrated mod is offered only where
   * one of them that fits the item's class and level puts it. Without them, by its spawn weights and the item's tags alone.
   */
  bones?: readonly Bone[];
  /**
   * Whether the item has a desecrated mod that is not of the desecrated pool: a usual mod a desecration revealed, which its
   * id does not tell. No other desecrated mod is offered then, as beside one of the pool.
   */
  desecrated?: boolean;
}

const AFFIX_TYPES = { Prefix: 'prefixes', Suffix: 'suffixes' } as const;

/**
 * The ids of the mods that can still go on an item that has `current`, by the game's rules: a prefix or a suffix with
 * a slot of its kind left (1 + 1 on a magic item, 3 + 3 on a rare), not on it already, that rolls on the item
 * ({@link canRoll}), desecration puts there on a rare item that has no desecrated mod yet ({@link canDesecrate}), a
 * Bloodmark puts there on an item that has no Bloodforged mod yet ({@link canBloodforge}; the item has it fractured) or a
 * source of `sources` puts there ({@link goesOn}),
 * shares no family with a mod it has (flat life
 * and the life hybrid never roll together) and whose {@link spawnLevel} is within the item level, or which a source puts there ({@link fitsItemLevel}). In the order of `mods`. An id of
 * `current` the data does not have takes no slot and no family. A mod of Fists of Stone counts as {@link countedMod} says.
 */
export function addableMods(
  item: RollItem,
  mods: Readonly<Record<string, AffixMod>>,
  current: readonly string[],
  { rarity, itemLevel, limits = AFFIX_LIMITS[rarity], sources = [], bones, desecrated: revealed = false }: AddableOptions,
): string[] {
  const usable = bones?.filter((bone) => boneFits(item, bone, itemLevel));
  const have = current.flatMap((id) => (Object.hasOwn(mods, id) ? [countedMod(mods, mods[id]!)] : []));
  const on = new Set(current);
  const taken = new Set(have.flatMap((mod) => mod.families));
  const count = (type: keyof typeof AFFIX_TYPES): number => have.filter((mod) => mod.generationType === type).length;
  const any = count('Prefix') + count('Suffix') < (limits.total ?? Infinity);
  const left = (type: keyof typeof AFFIX_TYPES): number => (any ? limits[AFFIX_TYPES[type]] - count(type) : 0);
  const open = { Prefix: left('Prefix') > 0, Suffix: left('Suffix') > 0 };
  // A bone desecrates an item that has no desecrated mod yet: one at a time.
  const desecrated = revealed || have.some(isDesecrated);
  // One Bloodmark an item.
  const bloodforged = have.some(isBloodforged);

  return Object.entries(mods)
    .filter(([id, mod]) => {
      const counted = countedMod(mods, mod);
      const { generationType, families } = counted;

      return (
        !on.has(id) &&
        (generationType === 'Prefix' || generationType === 'Suffix') &&
        open[generationType] &&
        fitsItemLevel(item, id, mod, itemLevel, sources) &&
        goesOn(item, id, mod, sources, rarity, usable) &&
        // A source puts one of Fists of Stone there, whatever the rarity.
        !((desecrated || rarity !== 'rare') && isDesecrated(counted)) &&
        !(bloodforged && isBloodforged(mod)) &&
        !families.some((family) => taken.has(family))
      );
    })
    .map(([id]) => id);
}


/** What {@link rollMods} reads of a mod beyond {@link AffixMod}: the range of each stat it rolls. This package's `Mod` fits. */
export interface RollableMod extends AffixMod {
  rolls: readonly { min: number; max: number }[];
}

export interface RollOptions extends AddableOptions {
  /**
   * The most mods the item ends with, those it has among them: one of {@link MOD_COUNTS}' for an item as the game makes it.
   * Without it, every slot is filled.
   */
  count?: number;
}

/** A mod on an item: its id and one value per roll. */
export interface RolledMod {
  id: string;
  values: number[];
}

/** Each of a mod's rolls at a random whole value of its range, both ends in, from random numbers in [0, 1). */
export function rollValues(mod: Pick<RollableMod, 'rolls'>, random: () => number = Math.random): number[] {
  return mod.rolls.map(({ min, max }) => min + Math.floor(random() * (max - min + 1)));
}

/**
 * The mods of an item that has `current`, its slots for the rarity filled at random as the game rolls them: each mod
 * picked among those that can still go on ({@link addableMods}) by the weight it rolls with there ({@link rollWeight}),
 * each of its rolls at a random value ({@link rollValues}), until no mod can go on or the item has `count`. A mod that does not roll there
 * ({@link canRoll}: a desecrated one, a Bloodforged one, a source's) is never picked. The mods of `current` stay, first.
 * A normal item takes none. `random` gives numbers in [0, 1): give a seeded one for the same item each time.
 */
export function rollMods(
  item: RollItem,
  mods: Readonly<Record<string, RollableMod>>,
  current: readonly RolledMod[],
  options: RollOptions,
  random: () => number = Math.random,
): RolledMod[] {
  const rolled = [...current];

  while (rolled.length < (options.count ?? Infinity)) {
    const ids = addableMods(item, mods, rolled.map(({ id }) => id), options);
    // Only a mod that rolls there has a weight: a desecrated one, or one a source alone puts on, is not rolled.
    const weights = ids.map((id) => rollWeight(item, mods[id]!, options.itemLevel));
    const total = weights.reduce((sum, weight) => sum + weight, 0);

    if (total === 0) {
      return rolled;
    }

    let at = random() * total;
    const index = weights.findIndex((weight) => (at -= weight) < 0);
    // A random number at the very top of [0, 1) can land past the last weight by rounding: the last mod then.
    const id = ids[index === -1 ? ids.length - 1 : index]!;

    rolled.push({ id, values: rollValues(mods[id]!, random) });
  }

  return rolled;
}
