/**
 * Where a mod can roll and the tier the game shows for it, from mod data and an item alone: nothing here reads a file,
 * so a browser imports it as `@poe2-toolkit/mod-extractor/rolls`.
 */

/** What {@link canRoll} reads of an item: item-extractor's `Item` fits. */
export interface RollItem {
  modDomain: string | null;
  tags: readonly string[];
}

/** What {@link canRoll} and {@link gameTier} read of a mod: this package's `Mod` fits. */
export interface RollMod {
  domain: string;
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
 * Whether a mod can roll on an item: it is in the item's domain, and the first of its spawn weights whose tag the item
 * has (`default` every item has) is above 0. GGG's own first-match gate.
 */
export function canRoll(item: RollItem, mod: RollMod): boolean {
  return mod.domain === item.modDomain && spawnsOn(item, mod);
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
}

const AFFIX_TYPES = { Prefix: 'prefixes', Suffix: 'suffixes' } as const;

/**
 * The ids of the mods that can still go on an item that has `current`, by the game's rules: a prefix or a suffix with
 * a slot of its kind left (1 + 1 on a magic item, 3 + 3 on a rare), not on it already, that rolls on the item
 * ({@link canRoll}), shares no family with a mod it has (flat life and the life hybrid never roll together) and is of a level within the item
 * level. In the order of `mods`. An id of `current` the data does not have takes no slot and no family.
 */
export function addableMods(
  item: RollItem,
  mods: Readonly<Record<string, AffixMod>>,
  current: readonly string[],
  { rarity, itemLevel = Infinity, limits = AFFIX_LIMITS[rarity] }: AddableOptions,
): string[] {
  const have = current.flatMap((id) => (Object.hasOwn(mods, id) ? [mods[id]!] : []));
  const on = new Set(current);
  const taken = new Set(have.flatMap((mod) => mod.families));
  const left = (type: keyof typeof AFFIX_TYPES): number =>
    limits[AFFIX_TYPES[type]] - have.filter((mod) => mod.generationType === type).length;
  const open = { Prefix: left('Prefix') > 0, Suffix: left('Suffix') > 0 };

  return Object.entries(mods)
    .filter(
      ([id, mod]) =>
        !on.has(id) &&
        (mod.generationType === 'Prefix' || mod.generationType === 'Suffix') &&
        open[mod.generationType] &&
        mod.level <= itemLevel &&
        canRoll(item, mod) &&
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
 * each of its rolls at a random value ({@link rollValues}), until no mod can go on. The mods of `current` stay, first.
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
    const weights = ids.map((id) => spawnWeight(item, mods[id]!));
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
