/**
 * How many sockets and how much quality one item may have: its base's, what its mods add or set, and what an
 * Exceptional base and corruption add, never more sockets than the cells it takes.
 */

import { AFFIX_LIMITS } from '@poe2-toolkit/mod-extractor/rolls';
import type { AffixLimits, AffixRarity } from '@poe2-toolkit/mod-extractor/rolls';

import { itemBase } from './bases.js';
import { JEWEL } from './jewels.js';
import { augmentStats } from './slots.js';
import { modStats } from './stats.js';
import { itemDefinition } from './stonefist.js';
import type { CoreAugment, CoreBase, CoreMod, ItemInstance, UniqueDefinition } from './types.js';

/**
 * The data the limits read: the bases by name, the mods by id for what an item's mods add (none without them), the
 * augments for what those in its sockets add (none without them), and the uniques' definitions for a unique's sockets.
 */
export interface LimitData {
  items: Readonly<Record<string, CoreBase>>;
  mods?: Readonly<Record<string, CoreMod>>;
  augments?: Readonly<Record<string, CoreAugment>>;
  uniques?: readonly UniqueDefinition[];
}

/** "Has 3 Sockets": the item's count, whatever its base's. */
const HAS_SOCKETS = 'local_has_X_sockets';
/** "Has no Sockets". */
const NO_SOCKETS = 'local_has_no_sockets';
/** "+1 to maximum Sockets". */
const MORE_SOCKETS = 'local_item_max_sockets_+';
/** "Maximum Quality is 40%". */
const QUALITY_IS = 'local_maximum_quality_is_%';
/** "+20% to Maximum Quality". */
const MORE_QUALITY = 'local_maximum_quality_+';
/** "+1 Prefix Modifier allowed", "-1 Suffix Modifier allowed": a Dusk Amulet's, a Gloam Ring's implicit. */
const MORE_PREFIXES = 'local_maximum_prefixes_allowed_+';
const MORE_SUFFIXES = 'local_maximum_suffixes_allowed_+';
/** "Can have 1 additional Crafted Modifier": Astrid's Creativity's, the one source of it. */
const MORE_CRAFTED = 'local_can_have_additional_crafted_mods';

/** "An item can only have one Crafted Modifier" (`KeywordPopups` `Crafted`). */
const CRAFTED = 1;

/**
 * A rare jewel's prefixes and suffixes. No table says them: they are the game's, by the jewels players have (1.0.1.2.2)
 * and Path of Building's.
 */
const RARE_JEWEL: AffixLimits = { prefixes: 2, suffixes: 2 };

/** The item's stats, from its own mods and then from the augments in its sockets. */
const statsOf = (data: LimitData, item: ItemInstance, base: CoreBase): { stat: string; value: number }[] => [...modStats(data, item, base), ...augmentStats(data, item)];

/**
 * Each value of a stat on the item, from its own mods and then from the augments in its sockets (their effects for its
 * slots: Serle's Triumph's "+1 Suffix Modifier allowed").
 */
function statValues(data: LimitData, item: ItemInstance, base: CoreBase, stat: string): number[] {
  return statsOf(data, item, base).flatMap((each) => (each.stat === stat ? [each.value] : []));
}

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/**
 * The most sockets the item may have: its base's `maxSockets`, a unique's its definition's (`sockets`), a "Has N Sockets"
 * mod's count in place of either, none with "Has no Sockets"; plus
 * each "+N to maximum Sockets"; on a base that takes sockets past its limit (`socketCap` above `maxSockets`: weapons and
 * armour), one more for an Exceptional base and one more once corrupted. Never more than the cells the base takes. `0`
 * for a base the data lacks, for a unique with jewel sockets of its own and no `sockets` in its definition (Tabula Rasa,
 * corrupted or not: they take the place of its augment sockets), and once an augment destroyed the item's sockets
 * (`socketsDestroyedBy`: Cadigan's Epiphany).
 */
export function socketLimit(data: LimitData, item: ItemInstance): number {
  const base = itemBase(data, item);

  const definition = itemDefinition(data, item);
  // A unique's own jewel sockets take the place of its augment sockets: Tabula Rasa has none, corrupted or not.
  const jewelsOnly = definition !== undefined && definition.sockets === undefined && (definition.jewelSockets ?? 0) > 0;

  if (base === undefined || jewelsOnly || item.socketsDestroyedBy !== undefined || statValues(data, item, base, NO_SOCKETS).length > 0) {
    return 0;
  }

  const natural = statValues(data, item, base, HAS_SOCKETS).at(-1) ?? definition?.sockets ?? base.maxSockets ?? 0;
  const past = (base.socketCap ?? 0) > (base.maxSockets ?? 0);
  const extra = past ? Number(item.exceptional === true) + Number(item.corrupted === true) : 0;
  const cells = (base.width ?? Infinity) * (base.height ?? Infinity);

  return Math.min(cells, natural + sum(statValues(data, item, base, MORE_SOCKETS)) + extra);
}

/**
 * The most prefixes and suffixes the item may have at a rarity: mod-extractor's `AFFIX_LIMITS` (1 + 1 magic, 3 + 3
 * rare), plus each "+N Prefix Modifier allowed" and "+N Suffix Modifier allowed" of its mods, its base's implicits
 * among them, and of the augments in its sockets: a rare Dusk Amulet (+1 prefix, -1 suffix) takes 4 prefixes and 2
 * suffixes, a rare bow with Serle's Triumph 3 and 4. A rare jewel takes 2 and 2, one more with a Liquid Emotion's "+1
 * Prefix Modifier allowed"; corruption may add one mod more of either kind (3 + 2 or 2 + 3, so a `total` of 5; 4 + 2 or 3 + 3 with
 * that mod). Never below 0. A normal item
 * takes none, and so does an item of a base the data lacks beyond `AFFIX_LIMITS`.
 */
export function affixLimits(data: LimitData, item: ItemInstance, rarity: AffixRarity): AffixLimits {
  const base = itemBase(data, item);
  const rareJewel = rarity === 'rare' && base?.itemClass === JEWEL;
  const limits = rareJewel ? RARE_JEWEL : AFFIX_LIMITS[rarity];

  if (rarity === 'normal' || base === undefined) {
    return limits;
  }

  const prefixes = Math.max(0, limits.prefixes + sum(statValues(data, item, base, MORE_PREFIXES)));
  const suffixes = Math.max(0, limits.suffixes + sum(statValues(data, item, base, MORE_SUFFIXES)));

  // The mod a corruption adds to a jewel is a prefix or a suffix: one slot more of either kind, not of both.
  return rareJewel && item.corrupted === true ? { prefixes: prefixes + 1, suffixes: suffixes + 1, total: prefixes + suffixes + 1 } : { prefixes, suffixes };
}

/**
 * The most crafted mods the item may have: one, and each "additional Crafted Modifier" of its mods and of the augments in
 * its sockets (Astrid's Creativity). `0` for a base the data lacks.
 */
export function craftedLimit(data: LimitData, item: ItemInstance): number {
  const base = itemBase(data, item);

  return base === undefined ? 0 : CRAFTED + sum(statValues(data, item, base, MORE_CRAFTED));
}

/** What the quality of an item is limited by, of its base. */
export type QualityBase = Partial<Pick<CoreBase, 'classFlags' | 'maxQuality' | 'qualityCap'>>;

/**
 * The most quality an item of a base may have by its stats (its mods' and its augments'), for an item not held as an
 * {@link ItemInstance}: {@link qualityLimit} has the rule.
 */
export function qualityLimitOf(base: QualityBase, stats: readonly { stat: string; value: number }[], corrupted: boolean): number {
  const values = (stat: string): number[] => stats.flatMap((each) => (each.stat === stat ? [each.value] : []));
  const set = values(QUALITY_IS).at(-1);

  if (set !== undefined) {
    return set;
  }

  const flask = (base.classFlags ?? []).includes('FLASK');
  const most = base.maxQuality ?? 0;
  const cap = flask && !corrupted ? most : (base.qualityCap ?? most);

  return cap + sum(values(MORE_QUALITY));
}

/**
 * The most quality the item may have: a "Maximum Quality is N%" mod's or augment's (Legacy of Serle's Grit), else its base's plus each "+N% to Maximum
 * Quality". The base's is its `qualityCap`, which a Vaal Infuser reaches and may leave the item uncorrupted (weapons,
 * armour, rings and amulets), except on a flask or a charm (class flag `FLASK`), where only corruption reaches it (23%):
 * there it is its `maxQuality` until the item is corrupted. `0` for a base the data lacks.
 */
export function qualityLimit(data: LimitData, item: ItemInstance): number {
  const base = itemBase(data, item);

  return base === undefined ? 0 : qualityLimitOf(base, statsOf(data, item, base), item.corrupted === true);
}
