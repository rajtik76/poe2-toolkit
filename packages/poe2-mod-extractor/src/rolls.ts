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
}

/** What {@link canRoll} and {@link gameTier} read of a mod: this package's `Mod` fits. */
export interface RollMod {
  domain: string;
  /** Its domain's number (this package's `domainId`, `Mods.Domain`): see {@link RollItem.modDomainId}. */
  domainId?: number | null;
  generationType: string;
  group: string | null;
  level: number;
  /** The tier by the id's ladder, which breaks a tie of levels. */
  tier: number | null;
  spawnWeights: readonly { tag: string; weight: number }[];
}

/**
 * The weight a mod rolls with on an item: that of the first of its spawn weights whose tag the item has (`default`
 * every item has), 0 when none matches. The game's chance of a mod is its weight over the sum of the weights of every
 * mod that can roll there: a weighted pick among {@link addableMods}.
 */
export function spawnWeight(item: Pick<RollItem, 'tags'>, mod: RollMod): number {
  return mod.spawnWeights.find((weight) => weight.tag === 'default' || item.tags.includes(weight.tag))?.weight ?? 0;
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

/** The desecrated mods' domain: `Mods.Domain` 28 (`domainId`), which dat-schema names `Unveiled` (`domain`). */
const DESECRATED_DOMAIN = { id: 28, name: 'Unveiled' } as const;

/**
 * Whether a mod is a desecrated one (domain 28, `Unveiled`, this package's `desecrated`): one the Well of Souls
 * reveals. By {@link RollMod.domainId} where the mod has it, else by name.
 */
export function isDesecrated(mod: Pick<RollMod, 'domain' | 'domainId'>): boolean {
  return mod.domainId != null ? mod.domainId === DESECRATED_DOMAIN.id : mod.domain === DESECRATED_DOMAIN.name;
}

/**
 * Whether desecration puts a mod on an item: a desecrated mod (domain `Unveiled`) where the first of its spawn weights
 * whose tag the item has is above 0, as {@link canRoll} reads them, whatever the item's domain. It never rolls
 * naturally: an Abyssal bone puts it on, revealed at the Well of Souls. Its tags keep it to its items (none of the
 * desecrated mods weighs `default` above 0): an amulet's to amulets, a jewel's to jewels, a waystone's to waystones.
 * Given the item's rarity, only a rare one: the bones desecrate a rare item ("Desecrates a Rare Amulet, Ring or Belt").
 */
export function canDesecrate(item: Pick<RollItem, 'tags'>, mod: RollMod, rarity?: AffixRarity): boolean {
  return isDesecrated(mod) && (rarity === undefined || rarity === 'rare') && spawnsOn(item, mod);
}

/**
 * A way a mod goes on items its spawn weights keep it off, which the game's data does not hold and an app supplies: the
 * affix pool of Runeforged gloves (`HandWraps*`, spawn weight 0 everywhere), a mod seen on items on trade. Or an
 * essence's, which the data does hold ({@link essenceSources}). The toolkit ships none: as a unique's definition, it is
 * the app's.
 */
export interface ModSource {
  /** mod-extractor's id of the mod. */
  mod: string;
  /** The item classes it goes on (`ItemClasses.Id`, item-extractor's `itemClass`): "Gloves". */
  itemClasses: readonly string[];
  /** Only on an item that has one of these tags too (Runeforged gloves: `runeforged`); on any item of the classes without. */
  tags?: readonly string[];
  /** How it is known, for the reader: "essence", "trade listing", "Path of Building". */
  source: string;
}

/** Whether a source puts its mod on an item: the item's class is one of its classes, and it has one of its tags if it names any. */
export function sourceFits(item: Pick<RollItem, 'tags' | 'itemClass'>, source: ModSource): boolean {
  return (
    item.itemClass != null &&
    source.itemClasses.includes(item.itemClass) &&
    (source.tags === undefined || source.tags.some((tag) => item.tags.includes(tag)))
  );
}

/**
 * Whether a mod goes on an item: it rolls there ({@link canRoll}), desecration puts it there ({@link canDesecrate}, on a
 * rare item where `rarity` is given), or a source of it puts it there ({@link sourceFits}) and it is of the item's domain.
 */
export function goesOn(item: RollItem, id: string, mod: RollMod, sources: readonly ModSource[] = [], rarity?: AffixRarity): boolean {
  return (
    canRoll(item, mod) ||
    canDesecrate(item, mod, rarity) ||
    (inDomain(item, mod) && sources.some((source) => source.mod === id && sourceFits(item, source)))
  );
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
 * `null` for a mod not in `mods`, without a group, or whose spawn weights keep it off the item.
 */
export function gameTier(item: Pick<RollItem, 'tags'>, mods: Readonly<Record<string, RollMod>>, id: string): number | null {
  // Own keys only: an id like "constructor" must not find the object's prototype.
  const mod = Object.hasOwn(mods, id) ? mods[id]! : undefined;

  if (mod === undefined || mod.group === null || !spawnsOn(item, mod)) {
    return null;
  }

  return 1 + siblingsOf(mods, mod).filter((other) => ranksAbove(mods[other]!, mod) && spawnsOn(item, mods[other]!)).length;
}

/** The mods {@link gameTier} counts over, with only what it reads: see {@link modLadders}. */
export type ModLadders = Record<string, RollMod>;

/**
 * The rungs of every ladder, for {@link gameTier} in place of the whole mod data: each mod with a group that some item
 * can roll (a spawn weight above 0), with only its domain, generation type, group, level, tier and spawn weights. A
 * sixth of the data's size (patch 1.0.0.3.3: 5805 of 18697 mods, 1.4 MB, 81 KB gzipped), for a page that shows tiers
 * without loading every mod. A mod no item can roll has no tier anyway.
 */
export function modLadders(mods: Readonly<Record<string, RollMod>>): ModLadders {
  return Object.fromEntries(
    Object.entries(mods)
      .filter(([, mod]) => mod.group !== null && mod.spawnWeights.some((weight) => weight.weight > 0))
      .map(([id, { domain, generationType, group, level, tier, spawnWeights }]) => [id, { domain, generationType, group, level, tier, spawnWeights }]),
  );
}

/** An item's rarity, as far as its affixes go. */
export type AffixRarity = 'normal' | 'magic' | 'rare';

/** The most prefixes and the most suffixes an item of each rarity carries. */
export const AFFIX_LIMITS: Readonly<Record<AffixRarity, { prefixes: number; suffixes: number }>> = {
  normal: { prefixes: 0, suffixes: 0 },
  magic: { prefixes: 1, suffixes: 1 },
  rare: { prefixes: 3, suffixes: 3 },
};

/** What {@link addableMods} reads of a mod beyond {@link RollMod}: this package's `Mod` fits. */
export interface AffixMod extends RollMod {
  /** Mods sharing a family never roll together. */
  families: readonly string[];
}

export interface AddableOptions {
  rarity: AffixRarity;
  /** The item level: a mod of a higher level does not roll. No limit without it. */
  itemLevel?: number;
  /** The most prefixes and suffixes, in place of {@link AFFIX_LIMITS} for the rarity. */
  limits?: { prefixes: number; suffixes: number };
  /**
   * The ways mods go on items their spawn weights keep them off ({@link ModSource}): an app's, an essence's
   * ({@link essenceSources}). Such a mod has no weight there, so {@link rollMods} never rolls it.
   */
  sources?: readonly ModSource[];
}

const AFFIX_TYPES = { Prefix: 'prefixes', Suffix: 'suffixes' } as const;

/**
 * The ids of the mods that can still go on an item that has `current`, by the game's rules: a prefix or a suffix with
 * a slot of its kind left (1 + 1 on a magic item, 3 + 3 on a rare), not on it already, that rolls on the item
 * ({@link canRoll}), desecration puts there on a rare item that has no desecrated mod yet ({@link canDesecrate}) or a
 * source of `sources` puts there ({@link goesOn}),
 * shares no family with a mod it has (flat life
 * and the life hybrid never roll together) and is of a level within the item level. In the order of `mods`. An id of
 * `current` the data does not have takes no slot and no family.
 */
export function addableMods(
  item: RollItem,
  mods: Readonly<Record<string, AffixMod>>,
  current: readonly string[],
  { rarity, itemLevel = Infinity, limits = AFFIX_LIMITS[rarity], sources = [] }: AddableOptions,
): string[] {
  const have = current.flatMap((id) => (Object.hasOwn(mods, id) ? [mods[id]!] : []));
  const on = new Set(current);
  const taken = new Set(have.flatMap((mod) => mod.families));
  const left = (type: keyof typeof AFFIX_TYPES): number =>
    limits[AFFIX_TYPES[type]] - have.filter((mod) => mod.generationType === type).length;
  const open = { Prefix: left('Prefix') > 0, Suffix: left('Suffix') > 0 };
  // A bone desecrates an item that has no desecrated mod yet: one at a time.
  const desecrated = have.some(isDesecrated);

  return Object.entries(mods)
    .filter(
      ([id, mod]) =>
        !on.has(id) &&
        (mod.generationType === 'Prefix' || mod.generationType === 'Suffix') &&
        open[mod.generationType] &&
        mod.level <= itemLevel &&
        goesOn(item, id, mod, sources, rarity) &&
        !(desecrated && isDesecrated(mod)) &&
        !mod.families.some((family) => taken.has(family)),
    )
    .map(([id]) => id);
}


/** What {@link rollMods} reads of a mod beyond {@link AffixMod}: the range of each stat it rolls. This package's `Mod` fits. */
export interface RollableMod extends AffixMod {
  rolls: readonly { min: number; max: number }[];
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
 * picked among those that can still go on ({@link addableMods}) by the weight it rolls with there ({@link spawnWeight}),
 * each of its rolls at a random value ({@link rollValues}), until no mod can go on. A mod that does not roll there
 * ({@link canRoll}: a desecrated one, a source's) is never picked. The mods of `current` stay, first.
 * A normal item takes none. `random` gives numbers in [0, 1): give a seeded one for the same item each time.
 */
export function rollMods(
  item: RollItem,
  mods: Readonly<Record<string, RollableMod>>,
  current: readonly RolledMod[],
  options: AddableOptions,
  random: () => number = Math.random,
): RolledMod[] {
  const rolled = [...current];

  for (;;) {
    const ids = addableMods(item, mods, rolled.map(({ id }) => id), options);
    // Only a mod that rolls there has a weight: a desecrated one, or one a source puts on, is not rolled.
    const weights = ids.map((id) => (canRoll(item, mods[id]!) ? spawnWeight(item, mods[id]!) : 0));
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
}
