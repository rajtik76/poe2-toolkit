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
 * Whether a mod can roll on an item: it is in the item's domain, and the first of its spawn weights whose tag the item
 * has (`default` every item has) is above 0. GGG's own first-match gate.
 */
export function canRoll(item: RollItem, mod: RollMod): boolean {
  if (mod.domain !== item.modDomain) {
    return false;
  }

  const gate = mod.spawnWeights.find((weight) => weight.tag === 'default' || item.tags.includes(weight.tag));

  return gate !== undefined && gate.weight > 0;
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
 * first, among the mods of its group, domain and generation type that can roll on this item. "+11(10-14) to maximum
 * Mana" is T11 on a wand, where eleven mana prefixes can roll; the same mod's {@link RollMod.tier} counts from the
 * lowest. `null` for a mod not in `mods`, without a group, or that cannot roll on the item.
 */
export function gameTier(item: RollItem, mods: Readonly<Record<string, RollMod>>, id: string): number | null {
  // Own keys only: an id like "constructor" must not find the object's prototype.
  const mod = Object.hasOwn(mods, id) ? mods[id]! : undefined;

  if (mod === undefined || mod.group === null || !canRoll(item, mod)) {
    return null;
  }

  return 1 + siblingsOf(mods, mod).filter((other) => ranksAbove(mods[other]!, mod) && canRoll(item, mods[other]!)).length;
}
