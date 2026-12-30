/** What an item gives, stat by stat: each value with the mod, the augment or the jewel it comes from, and their sums. */

import { baseRow } from './bases.js';
import { uniqueLines } from './definitions.js';
import { own } from './own.js';
import { modIncrease, modRaises, raisedValue } from './raise.js';
import type { ActiveRaise } from './raise.js';
import { appliedStats, augmentEffect, raisedStats } from './slots.js';
import { itemDefinition } from './stonefist.js';
import type { CoreAugment, CoreBase, CoreMod, ItemInstance, ItemMod, ModRaise, UniqueDefinition, UniqueModLine } from './types.js';

/** The data an item's stats are read from: item-extractor's items and `qualityTypes`, mod-extractor's mods, rune-extractor's augments, the uniques' definitions. */
export interface ItemStatsData {
  items: Readonly<Record<string, CoreBase>>;
  mods: Readonly<Record<string, CoreMod>>;
  augments: Readonly<Record<string, CoreAugment>>;
  uniques?: readonly UniqueDefinition[];
  /** Needed for an item with a `qualityType`. */
  qualityTypes?: Readonly<Record<string, ModRaise>>;
}

/** What of an item gives a stat: one of its mods, the augment in a socket, or a jewel in a jewel socket with what of it does. */
export type ItemStatSource =
  /** `index`: its place among the item's mods of the kind; `null` for an implicit of its base, or of its unique's definition, it does not list. */
  | { kind: 'implicit' | 'explicit' | 'enchant'; id: string; index: number | null }
  | { kind: 'augment'; name: string; socket: number }
  | { kind: 'jewel'; socket: number; source: ItemStatSource };

/** A stat, its raw value, and what gives it. */
export interface ItemStat {
  stat: string;
  value: number;
  source: ItemStatSource;
  /** The passives in a jewel's radius that each get the value, in place of the character: in no total. */
  radiusPassives?: 'small' | 'notable';
}

/** A mod of the item with its data, its values as rolled, `null` for a range not rolled. */
interface OwnMod {
  kind: 'implicit' | 'explicit' | 'enchant';
  id: string;
  index: number | null;
  mod: CoreMod;
  values: (number | null)[];
}

/**
 * A mod as the item has it. A roll with nothing to roll has its value without one given; `ranges` are a unique's own for
 * the mod's rolls.
 *
 * @throws for a mod the data lacks, and one given another number of values or ranges than it has rolls.
 */
function ownMod(
  data: ItemStatsData,
  kind: OwnMod['kind'],
  { id, values, ranges }: { id: string; values?: ItemMod['values']; ranges?: UniqueModLine['rolls'] },
  index: number | null,
): OwnMod {
  const mod = own(data.mods, id);

  if (mod === undefined) {
    throw new Error(`no mod "${id}"`);
  }

  if (values !== undefined && values.length !== mod.rolls.length) {
    throw new Error(`mod "${id}" has ${mod.rolls.length} rolls, given ${values.length} values`);
  }

  if (ranges !== undefined && ranges.length !== mod.rolls.length) {
    throw new Error(`mod "${id}" has ${mod.rolls.length} rolls, given ${ranges.length} ranges`);
  }

  return {
    kind,
    id,
    index,
    mod,
    values: mod.rolls.map((roll, i) => {
      const [min, max] = ranges?.[i] ?? [roll.min, roll.max];

      return values?.[i] ?? (min === max ? min : null);
    }),
  };
}

/** The implicits the item has by what it is: its unique's definition's at its picks, without one its base's. */
function fixedImplicits(data: ItemStatsData, item: ItemInstance, base: CoreBase): { id: string; ranges?: UniqueModLine['rolls'] }[] {
  const definition = itemDefinition(data, item);

  return definition === undefined
    ? (base.implicits ?? []).map((id) => ({ id }))
    : // A line without an id is the tooltip's text or a skill.
      uniqueLines(definition, item.picks).implicits.flatMap(({ id, rolls }) => (id === undefined ? [] : [{ id, ...(rolls !== undefined && { ranges: rolls }) }]));
}

/** The item's mods in the order of its fields, the implicits it has and does not list among them. */
function ownMods(data: ItemStatsData, item: ItemInstance, base: CoreBase): OwnMod[] {
  const { implicits = [], explicits = [], enchants = [] } = item;
  const unlisted = fixedImplicits(data, item, base).filter(({ id }) => !implicits.some((mod) => mod.id === id));

  return [
    ...implicits.map((mod, i) => ownMod(data, 'implicit', mod, i)),
    ...unlisted.map((line) => ownMod(data, 'implicit', line, null)),
    ...explicits.map((mod, i) => ownMod(data, 'explicit', mod, i)),
    ...enchants.map((mod, i) => ownMod(data, 'enchant', mod, i)),
  ];
}

/**
 * The item's kind of quality as what raises its mods, `undefined` for none.
 *
 * @throws when the data does not have it: the values would stay unraised without a word.
 */
function qualityRaise({ qualityTypes }: ItemStatsData, { quality = 0, qualityType }: ItemInstance): ActiveRaise | undefined {
  if (qualityType === undefined) {
    return undefined;
  }

  const type = own(qualityTypes, qualityType);

  if (type === undefined) {
    throw new Error(`no quality type "${qualityType}": give item-extractor's qualityTypes`);
  }

  return { tags: type.tags, implicits: type.implicits, explicits: type.explicits, percent: quality };
}

/** What the item's own mods give, their values raised by its kind of quality and by each other. */
function ownStats(data: ItemStatsData, item: ItemInstance, base: CoreBase): ItemStat[] {
  const mods = ownMods(data, item, base);
  const active = modRaises(mods, qualityRaise(data, item));

  return mods.flatMap(({ kind, id, index, mod, values }) => {
    const increase = kind === 'enchant' ? 0 : modIncrease(active, `${kind}s`, id, mod);
    const radius = mod.radiusPassives !== undefined && { radiusPassives: mod.radiusPassives };

    return mod.rolls.flatMap((roll, i): ItemStat[] => {
      const value = values[i]!;

      // A passive's skill id is no amount.
      return value === null || roll.passive === true ? [] : [{ stat: roll.stat, value: raisedValue(roll, value, increase), source: { kind, id, index }, ...radius }];
    });
  });
}

/**
 * What an item gives, stat by stat, each value with its source: its implicits, explicits and enchantments, raised by its
 * kind of quality and by the mods that raise others; the augments in its sockets for the slots of theirs that apply,
 * raised by the item's mods; the jewels in its jewel sockets, each with its own sources. {@link statTotals} sums them.
 *
 * Values are raw, as the data has them. A `local_...` stat is one of the item itself (its armour, its sockets), not of
 * the character. A value a jewel gives to each passive in its radius says so (`radiusPassives`) and is in no total. Left
 * out are an implicit with a range the item gives no value for, a value that is a passive's skill id (an instilled
 * notable), and the augments' bonded effects, which only some characters get.
 *
 * @throws for a base, a mod, an augment, a kind of quality or a unique's pick the data lacks, a mod with another number of values than
 * rolls, and one without `tagIds` where something raises mods by them: a sum without them would be wrong without a word.
 */
export function itemStats(data: ItemStatsData, item: ItemInstance): ItemStat[] {
  const base = baseRow(data, item);

  if (base === undefined) {
    throw new Error(`no base "${item.baseVariant ?? item.base}"`);
  }

  const stats = ownStats(data, item, base);
  const augments = item.sockets.flatMap((name, socket): ItemStat[] => {
    if (name === null) {
      return [];
    }

    const augment = own(data.augments, name);

    if (augment === undefined) {
      throw new Error(`no augment "${name}"`);
    }

    return raisedStats(appliedStats(data, item, augment), augmentEffect(stats, augment)).map((each) => ({ ...each, source: { kind: 'augment', name, socket } }));
  });
  const jewels = (item.jewels ?? []).flatMap((jewel, socket): ItemStat[] =>
    jewel === null ? [] : itemStats(data, jewel).map((each) => ({ ...each, source: { kind: 'jewel', socket, source: each.source } })),
  );

  return [...stats, ...augments, ...jewels];
}

/**
 * The values summed by stat id, in the order the stats first come: of an item's {@link itemStats}, of several items'
 * together. One with `radiusPassives` is not the character's and is left out.
 */
export function statTotals(stats: Iterable<{ stat: string; value: number; radiusPassives?: 'small' | 'notable' }>): Record<string, number> {
  const totals = new Map<string, number>();

  for (const { stat, value, radiusPassives } of stats) {
    if (radiusPassives === undefined) {
      totals.set(stat, (totals.get(stat) ?? 0) + value);
    }
  }

  return Object.fromEntries(totals);
}
