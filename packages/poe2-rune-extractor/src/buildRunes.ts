/**
 * Builds rune / soul-core data from GGPK tables, keyed by the game's id. Stats render via the stat-description engine
 * and are prefixed with the slot they apply to ("Helmet: 2% increased Experience gain"), following PoB's soul-core
 * export. Bonded effects render the same way into their own list. The icon stays a raw DDS path (decoded by {@link buildRuneIcons}).
 */

import { buildStatIndex, itemClassFlag, pickStatDescriptions, renderBlock } from '@poe2-toolkit/ggpk';
import type { GgpkSource, ItemClassFlag, StatDescriptions, StatIndex } from '@poe2-toolkit/ggpk';

/** How many augments of a kind an item may hold, from `SoulCoreLimits`. */
export interface RuneLimit {
  /** `SoulCoreLimits.Id`: `GenericLimit1`, `AncientAugment`, `AldursLegacyLimit1`. */
  id: string;
  /**
   * Whether the limit counts a kind of augment together (`SoulCoreLimits.Text` names it: "1 Ancient Augment", "1 Aldur's
   * Legacy"), every augment of the same `id`; else it counts the augment alone ("Limited to: 1").
   */
  shared: boolean;
  /** `SoulCoreLimits.Limit`. */
  count: number;
  /**
   * What the tooltip shows after its "Limited to" label: the row's `Text` with `{0}` filled by the count ("1 Ancient
   * Augment"), or the count alone where the row has no text ("1").
   */
  label: string;
  /** `label` as the game writes it, keyword links kept; only when it carries one. */
  labelMarkup?: string;
}

export interface Rune {
  /** The name the game shows, `BaseItemTypes.Name`: "Desert Rune". Its key is the game's id. */
  name: string;
  /** The game's number of the record, `BaseItemTypes.HASH32`, for information: nothing is keyed or linked by it, the id is the identifier. */
  hash: number;
  /** `core.RequiredLevel || null`: 0 (no requirement) becomes `null`. */
  levelRequirement: number | null;
  /** `"<slot>: <stat>"`. The slot is `SoulCoreStatCategories.Display`, or its `Id` when the display is empty. */
  effects: string[];
  /**
   * The effects as the game's tooltip writes them: the slot as the game names it (`Display`, else the names of its
   * `TargetItemClasses`: "Helmets", where `effects` reads "Helmet"), keyword links kept in slot and stat.
   */
  effectsMarkup: string[];
  bonded: string[];
  /** `bonded` as the game writes them, as `effectsMarkup`. */
  bondedMarkup: string[];
  /**
   * The stats behind the effects, one entry per slot (`SoulCoreStats` row): what an item applies of a socketed augment,
   * a rune's increase to its armour or physical damage. The values are the raw stat values.
   */
  effectStats: RuneSlotStats[];
  /** The same behind the bonded effects. */
  bondedStats: RuneSlotStats[];
  /**
   * The tags the augment gives the item it is socketed in, one entry per slot: a warping rune's "Body Armour: Can roll
   * Soul modifiers" gives a body armour `soul`, so mods of that spawn weight tag roll on it (mod-extractor's `canRoll`).
   * From the stats of `effectStats` that `Expedition2WarpingRuneStatToTag` maps to a tag (`warping_rune_add_item_tag_2`
   * to `soul`). Only on an augment that gives one.
   */
  itemTags?: RuneSlotTags[];
  /**
   * Each slot the lines name, as the player reads it in `effectsMarkup` ("Helmets", "Martial Weapon"), to the item
   * classes it applies to (`ItemClasses.Id`, as item-extractor's `itemClass`: "Helmet"), from
   * `SoulCoreStatCategories.TargetItemClasses`. Empty where the game's data names none: "All Equipment", "Armour",
   * "Martial Weapon".
   */
  slotClasses: Record<string, string[]>;
  /**
   * Each slot the lines name, keyed as in `slotClasses`, to the `ItemClassFlags` flag an item class needs for the slot to
   * apply to it (`SoulCoreStatCategories.ItemClassFlag`): "Martial Weapon" `WEAPON`, "Armour" `ARMOUR`, "Weapon"
   * `WEAPON` beside its caster classes; `null` for a slot of its classes alone. A slot applies to an item whose class
   * is in `slotClasses` or has the flag (item-extractor's `classFlags`); one with neither ("All Equipment") to any.
   */
  slotFlags: Record<string, ItemClassFlag | null>;
  /**
   * Each slot the lines name, keyed as in `slotClasses`, to its category's `SoulCoreStatCategories.Id` ("Martial Or
   * Caster Weapon" for "Weapon"): a key that stays when the shown label changes.
   */
  slotIds: Record<string, string>;
  icon: string | null;
  /**
   * What the game draws in a socket holding the augment, over the empty socket (`ui/socket-empty.png`): a UIImages
   * sprite name from `CustomSocketArt.Art` ("Art/2DArt/UIImages/InGame/RuneSocketFilledFire"), decoded by
   * {@link buildRuneIcons} to that name plus `.png`. `null` for an augment the table has no row for (idols, the ward and
   * charging runes, some others): no table names what the game draws for those.
   */
  socketArt: string | null;
  /**
   * What the game shows in a socket holding the augment, over the empty socket: `socketArt`, else the art of its kind
   * ({@link DEFAULT_SOCKET_ART}): a rune's `RuneSocketFilled`, a soul core's `SoulCoresSocketFilled`, an idol's Azmeri art
   * of its colour (its `primal_idol`, `sacred_idol`, `vivid_idol` or `wild_idol` tag). `null` where neither says: the
   * four Carved idols, tagged `rune`. No table holds the defaults; they are the game's, seen in it (a Lesser Ward Rune, an
   * Idol of Kraityn), the soul core's by likeness.
   */
  socketArtShown: string | null;
  /** The augment's kind as the player reads it, `SoulCoreTypes.Name`: "Rune", "Soul Core", "Idol", ... */
  type: string | null;
  /** `type` as the game writes it, keyword link kept (`[SoulCore|Soul Core]`); only when it carries one. */
  typeMarkup?: string;
  /**
   * The stat of an item that raises the effect of its socketed augments of this kind (`SoulCoreTypes.EffectStat`):
   * `local_rune_effect_+%` for a rune ("100% increased effect of Socketed Runes"), `local_soul_core_effect_+%` for a soul
   * core. `null` for a kind that has none; `local_socketed_items_effect_+%` raises every kind.
   */
  effectStat: string | null;
  /** The socketing limit, or `null` when the augment has none. */
  limit: RuneLimit | null;
  /** `CurrencyItems.StackSize` of the augment's base, or `null` when the base is no currency item (the unique augments). */
  stackSize: number | null;
  /**
   * The augment's own description: `SoulCores.Description` (a `ClientStrings2` row), else the base's
   * `CurrencyItems.Description`; `null` when neither has one. The game's generic text for that case is
   * `ClientStrings.ItemDescriptionSoulCore`, which this package does not fill in.
   */
  description: string | null;
  /** `description` as the game writes it, keyword links kept; only when it carries one. */
  descriptionMarkup?: string;
  /** `SoulCores.ExtraDescription` (a `ClientStrings2` row), or `null`. */
  extraDescription: string | null;
  /** `extraDescription` as the game writes it, keyword links kept; only when it carries one. */
  extraDescriptionMarkup?: string;
  /** The base's flavour text (`BaseItemTypes.FlavourText` -> `FlavourText.Text`), lines split by `\n`; `null` without one. */
  flavourText: string | null;
  /** `SoulCores.IsSocketBound`: once socketed, the augment cannot be replaced. */
  socketBound: boolean;
  /** `SoulCores.CanSocketInUniqueItems`: whether the augment goes in a unique item. */
  canSocketInUniqueItems: boolean;
  /** `SoulCores.CanSocketInJewellery`: whether it goes in a ring, an amulet or a belt that has a socket. */
  canSocketInJewellery: boolean;
  /** `SoulCores.CanSocketInCorruptedSanctified`: whether it goes in a corrupted or sanctified item. */
  canSocketInCorruptedSanctified: boolean;
  /**
   * `SoulCores.CanSocketInMartialArtistSlots`, as the table holds it: whether it goes in the Martial Artist's chakras
   * (Runic Meridians; Path of Building's `canSocketInChakraSlots`), no item's sockets.
   */
  canSocketInMartialArtistSlots: boolean;
}

/** The stats an augment grants in one slot. */
export interface RuneSlotStats {
  /** The slot as the player reads it in `effectsMarkup`, a key of `slotClasses` ("Helmets"); empty for a line with none. */
  slot: string;
  stats: RuneStat[];
}

/** A stat with its raw value. */
export interface RuneStat {
  stat: string;
  value: number;
  /**
   * `false` where the game never scales the value (`Stats.IsScalable`): an item's "increased effect of Socketed Augment
   * Items" does not raise it. Only on such a stat.
   */
  scalable?: false;
}

/** The tags an augment gives its item in one slot. */
export interface RuneSlotTags {
  /** The slot, as in {@link RuneSlotStats.slot}. */
  slot: string;
  /** `Tags.Id`: "soul". */
  tags: string[];
}

/** Every augment by the game's id, `BaseItemTypes.Id`: `Metadata/Items/SoulCores/RuneFire`. */
export type RuneData = Record<string, Rune>;

const IN_GAME = 'Art/2DArt/UIImages/InGame/';

/**
 * What the game shows in a socket holding an augment `CustomSocketArt` has no row for, as UIImages sprite names: by the
 * augment's kind (`SoulCoreTypes.Id`), an idol by its colour tag. Seen in the game: a Lesser Ward Rune shows the rune's,
 * an Idol of Kraityn (`vivid_idol`) the vivid Azmeri art; every idol with a row has the Azmeri art of its tag. The soul
 * core's is by likeness: one soul core has no row.
 */
export const DEFAULT_SOCKET_ART = {
  Rune: `${IN_GAME}RuneSocketFilled`,
  SoulCore: `${IN_GAME}SoulCoresSocketFilled`,
  primal_idol: `${IN_GAME}AzmeriSocketFilledPrimal`,
  sacred_idol: `${IN_GAME}AzmeriSocketFilledSacred`,
  vivid_idol: `${IN_GAME}AzmeriSocketFilledVivid`,
  wild_idol: `${IN_GAME}AzmeriSocketFilledWild`,
} as const;

/** The default art of an augment's kind, an idol's by its colour tag; `null` for one neither names. */
function defaultSocketArt(kind: string | undefined, tags: readonly string[]): string | null {
  const defaults: Readonly<Record<string, string>> = DEFAULT_SOCKET_ART;
  const key = kind === 'Idol' ? tags.find((tag) => Object.hasOwn(defaults, tag)) : kind;

  return key !== undefined && Object.hasOwn(defaults, key) ? defaults[key]! : null;
}

const STAT_DESCRIPTIONS_PATH = 'data/statdescriptions/stat_descriptions.csd';

interface SoulCoreRow {
  BaseItemType?: number | null;
  RequiredLevel?: number;
  Limit?: number | null;
  Description?: number | null;
  ExtraDescription?: number | null;
  Type?: number | null;
  IsSocketBound?: boolean;
  CanSocketInUniqueItems?: boolean;
  CanSocketInJewellery?: boolean;
  CanSocketInCorruptedSanctified?: boolean;
  CanSocketInMartialArtistSlots?: boolean;
}
interface SoulCoreStatRow {
  SoulCore?: number | null;
  StatCategory?: number | null;
  Stats?: number[];
  StatsValues?: number[];
  BondedStats?: number[];
  BondedStatsValues?: number[];
}
interface SoulCoreStatCategoryRow { Id?: string; Display?: string; TargetItemClasses?: number[]; ItemClassFlag?: number }
interface ItemClassRow { Id?: string; Name?: string }
interface SoulCoreTypeRow { Id?: string; Name?: string; EffectStat?: number | null }
interface SoulCoreLimitRow { Id?: string; Limit: number; Text: string }
interface ClientStringRow { Text?: string }
interface CurrencyItemRow { BaseItemType?: number | null; StackSize?: number; Description?: string }
interface BaseItemTypeRow { Id?: string; HASH32?: number; Name?: string; ItemVisualIdentity?: number | null; FlavourText?: number | null; Tags?: number[] }
interface TagRow { Id?: string }
interface FlavourTextRow { Text?: string }
interface CustomSocketArtRow { BaseItemType?: number | null; Art?: string }
interface ItemVisualIdentityRow { DDSFile?: string }
interface StatRow { Id?: string; IsScalable?: boolean }
interface WarpingRuneStatToTagRow { Stat?: number | null; Tag?: number | null }

function stripBbcode(text: string): string {
  return text.replace(/\[([^\]]+)\]/g, (_, inner: string) => {
    const pipe = inner.lastIndexOf('|');

    return pipe === -1 ? inner : inner.slice(pipe + 1);
  });
}

/**
 * A text as the player reads it under `key` (trimmed, `null` when empty), and as the game writes it under `keyMarkup`
 * when it carries a link.
 */
function marked<K extends string>(key: K, written: string | undefined): Record<K, string | null> & Partial<Record<`${K}Markup`, string>> {
  const trimmed = (written ?? '').trim();
  const plain = stripBbcode(trimmed);

  return {
    [key]: plain || null,
    ...(plain !== trimmed && { [`${key}Markup`]: trimmed }),
  } as Record<K, string | null> & Partial<Record<`${K}Markup`, string>>;
}

/** `"<slot>: <line>"`, or the line alone without a slot. */
function withSlot(slot: string, line: string): string {
  return slot ? `${slot}: ${line}` : line;
}

function runeLimit(row: SoulCoreLimitRow | undefined): RuneLimit | null {
  if (!row) {
    return null;
  }

  const written = (row.Text || '{0}').replace('{0}', String(row.Limit)).trim();
  const label = stripBbcode(written);

  return { id: row.Id ?? '', shared: Boolean(row.Text), count: row.Limit, label, ...(label !== written && { labelMarkup: written }) };
}

async function readCsd(source: GgpkSource, path: string): Promise<string> {
  const bytes = await source.file(path);

  if (!bytes) {
    throw new Error(`stat descriptions not found: ${path}`);
  }

  return Buffer.from(bytes).toString('utf16le');
}

/** One parse of the description file per source: {@link buildRunes} and {@link buildRuneDescriptions} share it. */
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

/**
 * The blocks of `stat_descriptions.csd` that render the stats of the augments' effects and bonded effects, as
 * `@poe2-toolkit/ggpk`'s `pickStatDescriptions` gives them: what writes an item's socketed augments, their stats summed,
 * as the game writes them (tooltip-core's item tooltip).
 */
export async function buildRuneDescriptions(source: GgpkSource, runes: RuneData): Promise<StatDescriptions> {
  const stats = new Set(
    Object.values(runes).flatMap((rune) => [...rune.effectStats, ...rune.bondedStats].flatMap((entry) => entry.stats.map(({ stat }) => stat))),
  );

  return pickStatDescriptions(await statIndexOfSource(source), stats);
}

/** Without the column every value would read as one the game scales. */
function assertScalable(Stats: StatRow[]): void {
  if (Stats.length > 0 && Stats.every((stat) => stat.IsScalable === undefined)) {
    throw new Error('Stats has no IsScalable column: decode the tables again with the GGPK_COLUMNS of this version');
  }
}

export async function buildRunes(source: GgpkSource): Promise<RuneData> {
  const SoulCores = (await source.table('SoulCores')) as SoulCoreRow[];

  // Tables decoded before the column was read lack it in every row: read on, no augment would go in those slots.
  if (SoulCores.length > 0 && SoulCores.every((core) => core.CanSocketInMartialArtistSlots === undefined)) {
    throw new Error('SoulCores has no CanSocketInMartialArtistSlots column: decode the tables again with the GGPK_COLUMNS of this version');
  }

  const SoulCoreStats = (await source.table('SoulCoreStats')) as SoulCoreStatRow[];
  const SoulCoreStatCategories = (await source.table('SoulCoreStatCategories')) as SoulCoreStatCategoryRow[];
  const ItemClasses = (await source.table('ItemClasses')) as ItemClassRow[];
  const SoulCoreTypes = (await source.table('SoulCoreTypes')) as SoulCoreTypeRow[];
  // Both columns are set on every row of the decoded table.
  const SoulCoreLimits = (await source.table('SoulCoreLimits')) as unknown as SoulCoreLimitRow[];
  const ClientStrings2 = (await source.table('ClientStrings2')) as ClientStringRow[];
  const CurrencyItems = (await source.table('CurrencyItems')) as CurrencyItemRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const Tags = (await source.table('Tags')) as TagRow[];
  const ItemVisualIdentity = (await source.table('ItemVisualIdentity')) as ItemVisualIdentityRow[];
  const Stats = (await source.table('Stats')) as StatRow[];

  assertScalable(Stats);

  const FlavourText = (await source.table('FlavourText')) as FlavourTextRow[];
  const CustomSocketArt = (await source.table('CustomSocketArt')) as CustomSocketArtRow[];
  const WarpingRuneStatToTag = (await source.table('Expedition2WarpingRuneStatToTag')) as WarpingRuneStatToTagRow[];

  const statIndex = await statIndexOfSource(source);

  // A stat that gives the item a tag (`warping_rune_add_item_tag_2`) -> the tag (`soul`).
  const tagByStat = new Map(
    WarpingRuneStatToTag.flatMap(({ Stat, Tag }) => {
      const stat = Stat != null ? Stats[Stat]?.Id : undefined;
      const tag = Tag != null ? Tags[Tag]?.Id : undefined;

      return stat && tag ? [[stat, tag] as const] : [];
    }),
  );
  const itemTags = (effectStats: readonly RuneSlotStats[]): RuneSlotTags[] =>
    effectStats.flatMap(({ slot, stats }) => {
      const tags = stats.flatMap(({ stat, value }) => (value > 0 && tagByStat.has(stat) ? [tagByStat.get(stat)!] : []));

      return tags.length > 0 ? [{ slot, tags }] : [];
    });

  // SoulCore index -> its stat rows (a core groups several stat categories).
  const statRowsByCore = new Map<number, SoulCoreStatRow[]>();

  for (const row of SoulCoreStats) {
    if (row.SoulCore == null) {
      continue;
    }

    const list = statRowsByCore.get(row.SoulCore) ?? [];
    list.push(row);
    statRowsByCore.set(row.SoulCore, list);
  }

  const socketArtByBase = new Map<number, string>();

  for (const row of CustomSocketArt) {
    if (row.BaseItemType != null && row.Art) {
      socketArtByBase.set(row.BaseItemType, row.Art);
    }
  }

  const currencyByBase = new Map<number, CurrencyItemRow>();

  for (const row of CurrencyItems) {
    if (row.BaseItemType != null) {
      currencyByBase.set(row.BaseItemType, row);
    }
  }

  const runes: RuneData = {};

  /** A row's stats paired with their values, unresolvable ones dropped. */
  function statPairs(stats: number[] | undefined, values: number[] | undefined): RuneStat[] {
    // Pair each stat with its value before dropping unresolvable stat rows, so a gap never shifts values onto the wrong stats.
    return (stats ?? [])
      .flatMap((index, slotIndex): RuneStat[] => {
        const { Id, IsScalable } = Stats[index] ?? {};

        // A row has a value for each of its stats (DATA.md).
        return Id ? [{ stat: Id, value: values![slotIndex]!, ...(IsScalable === false && { scalable: false }) }] : [];
      });
  }

  /** A row's lines as the game writes them, keyword links kept, without the slot. */
  function statLines(pairs: readonly RuneStat[]): string[] {
    const { lines } = renderBlock(statIndex, pairs.map((pair) => pair.stat), pairs.map((pair) => pair.value), {
      descriptionOrder: true,
      markup: true,
    });

    // GGG templates carry literal "\n" for multi-line stats; make it a real newline.
    return lines.map((line) => line.replace(/\\n/g, '\n'));
  }

  const clientString = (row: number | null | undefined): string | undefined => (row != null ? ClientStrings2[row]?.Text : undefined);

  SoulCores.forEach((core, coreIndex) => {
    const base = core.BaseItemType != null ? BaseItemTypes[core.BaseItemType] : undefined;
    // GGG sometimes leaves stray spaces around a name.
    const name = base?.Name?.trim();

    // Unreleased cores carry DNT in the name ("[DNT-Unused] Rune of Chance").
    if (!base || !name || name.includes('DNT')) {
      return;
    }

    const lists = {
      effects: [] as string[],
      effectsMarkup: [] as string[],
      bonded: [] as string[],
      bondedMarkup: [] as string[],
      effectStats: [] as RuneSlotStats[],
      bondedStats: [] as RuneSlotStats[],
    };
    const slotClasses: Record<string, string[]> = {};
    const slotFlags: Record<string, ItemClassFlag | null> = {};
    const slotIds: Record<string, string> = {};

    for (const row of statRowsByCore.get(coreIndex) ?? []) {
      const category = row.StatCategory != null ? SoulCoreStatCategories[row.StatCategory] : undefined;
      const targets = (category?.TargetItemClasses ?? []).flatMap((index) => ItemClasses[index] ?? []);
      const classes = targets.flatMap((target) => target.Name || []).join(', ');
      // PoB's label (the display, else the id), and the game's (the display, else the item classes it targets).
      const slot = stripBbcode(category?.Display || category?.Id || '').trim();
      const gameSlot = (category?.Display || classes || category?.Id || '').trim();
      const effectPairs = statPairs(row.Stats, row.StatsValues);
      const bondedPairs = statPairs(row.BondedStats, row.BondedStatsValues);
      const effects = statLines(effectPairs);
      const bonded = statLines(bondedPairs);
      const slotKey = stripBbcode(gameSlot);

      lists.effects.push(...effects.map((line) => withSlot(slot, stripBbcode(line))));
      lists.effectsMarkup.push(...effects.map((line) => withSlot(gameSlot, line)));
      lists.bonded.push(...bonded.map((line) => withSlot(slot, stripBbcode(line))));
      lists.bondedMarkup.push(...bonded.map((line) => withSlot(gameSlot, line)));

      if (effectPairs.length > 0) {
        lists.effectStats.push({ slot: slotKey, stats: effectPairs });
      }

      if (bondedPairs.length > 0) {
        lists.bondedStats.push({ slot: slotKey, stats: bondedPairs });
      }

      if (gameSlot) {
        slotClasses[slotKey] = targets.flatMap((target) => target.Id || []);
        slotFlags[slotKey] = itemClassFlag(category?.ItemClassFlag);
        // A label comes from a category, and every decoded category row has its Id.
        slotIds[slotKey] = category!.Id!;
      }
    }

    const ivi = base.ItemVisualIdentity;
    // A core with a base has its row index.
    const currency = currencyByBase.get(core.BaseItemType!);
    const flavour = base.FlavourText != null ? FlavourText[base.FlavourText]?.Text : undefined;
    const tags = itemTags(lists.effectStats);

    // Every row of the table has its id and its number.
    runes[base.Id!] = {
      name,
      hash: base.HASH32!,
      levelRequirement: core.RequiredLevel || null,
      ...lists,
      ...(tags.length > 0 && { itemTags: tags }),
      slotClasses,
      slotFlags,
      slotIds,
      icon: ivi != null ? ItemVisualIdentity[ivi]?.DDSFile ?? null : null,
      socketArt: socketArtByBase.get(core.BaseItemType!) ?? null,
      socketArtShown:
        socketArtByBase.get(core.BaseItemType!) ??
        defaultSocketArt(core.Type != null ? SoulCoreTypes[core.Type]?.Id : undefined, (base.Tags ?? []).flatMap((tag) => Tags[tag]?.Id ?? [])),
      ...marked('type', core.Type != null ? SoulCoreTypes[core.Type]?.Name : undefined),
      effectStat: Stats[SoulCoreTypes[core.Type ?? -1]?.EffectStat ?? -1]?.Id ?? null,
      limit: runeLimit(core.Limit != null ? SoulCoreLimits[core.Limit] : undefined),
      stackSize: currency?.StackSize ?? null,
      ...marked('description', clientString(core.Description) || currency?.Description),
      ...marked('extraDescription', clientString(core.ExtraDescription)),
      flavourText: flavour?.replace(/\r/g, '').trim() || null,
      socketBound: core.IsSocketBound === true,
      canSocketInUniqueItems: core.CanSocketInUniqueItems === true,
      canSocketInJewellery: core.CanSocketInJewellery === true,
      canSocketInCorruptedSanctified: core.CanSocketInCorruptedSanctified === true,
      canSocketInMartialArtistSlots: core.CanSocketInMartialArtistSlots === true,
    };
  });

  return runes;
}
