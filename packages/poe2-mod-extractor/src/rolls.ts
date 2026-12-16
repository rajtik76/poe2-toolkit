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

/** Whether the first of a mod's spawn weights whose tag the item has (`default` every item has) is above 0. */
function spawnsOn(item: Pick<RollItem, 'tags'>, mod: RollMod): boolean {
  const gate = mod.spawnWeights.find((weight) => weight.tag === 'default' || item.tags.includes(weight.tag));

  return gate !== undefined && gate.weight > 0;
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
