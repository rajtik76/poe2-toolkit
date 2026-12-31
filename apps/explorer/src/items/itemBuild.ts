import { pickStatDescriptions, statIndexOf } from '@poe2-toolkit/ggpk/stat-descriptions';
import { affixLimits, assembleItem, canBeInstilled, checkUniqueDefinitions, itemBase, ItemPartsError, itemStats, itemTags, jewelProblem, newUnique, socketLimit, socketProblem, uniqueVariant } from '@poe2-toolkit/item-core';
import type { ItemInstance, ItemMod, ItemParts, ItemProblem, ItemStat, ItemStatSource, UniqueDefinition } from '@poe2-toolkit/item-core';
import type { Item, ItemBaseVariant } from '@poe2-toolkit/item-extractor';
import type { Mod } from '@poe2-toolkit/mod-extractor';
import { addableMods, canCorrupt, canRoll, enchantmentKind, essenceSources, fitsItemLevel, gameTier, genesisTreeSources, isBloodforged, isDesecrated, isVaalUnique, liquidEmotionSources, sourceFits, stonefistSources } from '@poe2-toolkit/mod-extractor/rolls';
import type { AffixLimits, ModSource } from '@poe2-toolkit/mod-extractor/rolls';
import type { RuneData } from '@poe2-toolkit/rune-extractor';
import { instanceData, itemInstanceInput, jewelInfo } from '@poe2-toolkit/tooltip-core';
import type { TooltipData, TooltipInput } from '@poe2-toolkit/tooltip-core';
import { instillableNodes } from '@poe2-toolkit/tree-core';
import type { JewelInfo, TreeNode } from '@poe2-toolkit/tree-core';
import type { GemSource } from '../data/gemBundle';
import type { ItemSource } from '../data/itemBundle';
import type { RuneSource } from '../data/runeBundle';
import { SAMPLE_UNIQUES } from '../data/sampleUniques';
import { markOf, MARKS, withMark } from './urlState';
import type { ItemRarity, ItemsPick, Mark, PickedMod } from './urlState';

/** What buildTooltip is given for an item. */
export type ItemInput = Extract<TooltipInput, { kind: 'item' }>;

/** Whether a base takes mods here: gear with a mod domain. A unique's mods are not in the game's data. */
export function craftable(item: Item): boolean {
  return item.rarity === 'normal' && item.gearCategory !== null && item.modDomain !== null;
}

/** The rarities a base can be made here: normal, and magic and rare where item-extractor's `rarities` has them (a flask or a charm is never rare). */
export function raritiesOf(item: Item): ItemRarity[] {
  if (!craftable(item)) {
    return ['normal'];
  }

  return ['normal', ...(['magic', 'rare'] as const).filter((rarity) => (item.rarities ?? []).includes(rarity))];
}

/** The quality the item's quality chip sets: the most it takes (item-extractor's `maxQuality`), 0 for none. */
export function qualityOf(item: Item): number {
  return item.maxQuality ?? 0;
}

/** The mod of an amulet's first instilled notable: its value is the notable. */
const INSTILLED_MOD = 'GrantedPassive';

/** Whether the sheet asks for a notable: the item can be instilled (item-core's `canBeInstilled`), or the pick names one to take off. */
export function takesNotable(source: ItemSource, pick: ItemsPick, instance: ItemInstance | null, runes: RuneData | null): boolean {
  return (
    pick.notable !== null ||
    (instance !== null && canBeInstilled({ items: source.items, augments: runes ?? {}, mods: source.mods, uniques: fittingUniques(source) }, instance))
  );
}

/** What names an instilled notable and what makes it one: tree-core's nodes. */
export type Passives = Readonly<Record<number, Pick<TreeNode, 'skill' | 'name' | 'recipe'>>>;

/** The passives an amulet can be instilled with (tree-core's `instillableNodes`), as options. */
export function notableOptions(passives: Passives): { value: string; label: string }[] {
  return instillableNodes({ nodes: passives }).map(({ skill, name }) => ({ value: String(skill), label: name }));
}

/** The mods a corruption puts on the base, by mod-extractor's rules; those the data gives no weight, and so no item, left out. */
export function corruptionOptions(source: ItemSource, item: Item | ItemBaseVariant): { value: string; label: string }[] {
  return Object.entries(source.mods).flatMap(([id, mod]) =>
    enchantmentKind(id, mod) === 'corruption' && mod.spawnWeights.some(({ weight }) => weight > 0) && canCorrupt(item, id, mod) ? [{ value: id, label: mod.stats.join(' / ') }] : [],
  );
}

/** The pick's enchantments: the notable, and the corruption's mod at the top of its rolls (a mod the data lacks as named). */
export function enchantsOf(mods: ItemSource['mods'], { enchant, notable }: Pick<ItemsPick, 'enchant' | 'notable'>): ItemMod[] {
  const known = enchant !== null && Object.hasOwn(mods, enchant) ? mods[enchant]! : null;

  return [
    ...(notable === null ? [] : [{ id: INSTILLED_MOD, values: [notable] }]),
    ...(enchant === null ? [] : [{ id: enchant, values: known === null ? [] : known.rolls.map((roll) => roll.max) }]),
  ];
}

/** The kinds of quality a Catalyst gives an item of the base's class (item-extractor's `qualityTypes`), as options: none for most gear. */
export function qualityKinds(source: ItemSource, { itemClass }: Item): { value: string; label: string }[] {
  return Object.entries(source.qualityTypes).flatMap(([id, kind]) =>
    itemClass !== null && kind.itemClasses.includes(itemClass) ? [{ value: id, label: `${kind.name} · ${kind.catalyst}` }] : [],
  );
}

/**
 * The rows of a base's name a player's item can be (item-extractor's `baseVariants`, the ones only a unique is on left
 * out): a Two-Stone Ring's three pairs of resistances, a Shrine Sceptre's three Purities. Empty for a base of one row.
 */
export function baseRows(item: Item): ItemBaseVariant[] {
  return (item.baseVariants ?? []).filter((row) => !row.uniqueOnly);
}

/** What tells a row from the others: the skills it grants and its implicits as the game writes them, else its id. */
export function rowLabel(source: ItemSource, row: ItemBaseVariant): string {
  const shown = [...row.grantedSkills.map((skill) => skill.name), ...row.implicits.flatMap((id) => source.mods[id]?.stats ?? [])];

  return shown.length === 0 ? row.id : `${row.id} · ${shown.join(' / ')}`;
}

/** The base the pick is read as (item-core's `itemBase`): the row of its name it picks, else the item itself. */
export function shownBase(source: ItemSource, item: Item, pick: ItemsPick): Item | ItemBaseVariant {
  return pick.baseVariant === null ? item : (itemBase(source, { base: pick.item!, baseVariant: pick.baseVariant }) ?? item);
}

/**
 * The base the item is put together on (item-core's `itemBase` of it): a unique's row of its base too (Guiding Palm's
 * Cold, the Shrine Sceptre of Purity of Ice: the skill it grants), else the pick's as {@link shownBase} reads it.
 */
export function builtBase(source: ItemSource, item: Item, pick: ItemsPick, instance: ItemInstance | null): Item | ItemBaseVariant {
  return instance === null ? shownBase(source, item, pick) : (itemBase(source, instance) ?? item);
}

/** The explorer's definitions of uniques that fit this extract (item-core's `checkUniqueDefinitions` finds no problem). */
export function fittingUniques(source: ItemSource, uniques: readonly UniqueDefinition[] = SAMPLE_UNIQUES): UniqueDefinition[] {
  const unfit = new Set(checkUniqueDefinitions({ items: source.items, augments: {}, mods: source.mods }, uniques).map((issue) => issue.unique));

  return uniques.filter((definition) => !unfit.has(definition.unique));
}

/** The explorer's definition of a unique, where it fits this extract; null for none. */
export function definitionOf(source: ItemSource, name: string | null): UniqueDefinition | null {
  return fittingUniques(source).find((definition) => definition.unique === name) ?? null;
}

/**
 * The item's art: the row of its base's name it is (item-core's `itemBase`: a Shrine Sceptre of Purity of Ice), a
 * unique's own, or the variant the options of its definition pick (item-core's `uniqueVariant`: Grand Spectrum's
 * Emerald); null for an item without art.
 */
export function artOf(source: ItemSource, item: Item, instance: ItemInstance | null): string | null {
  if (instance?.unique === undefined && instance?.baseVariant !== undefined) {
    return itemBase(source, instance)?.icon ?? item.icon;
  }

  const definition = instance?.unique === undefined ? null : definitionOf(source, instance.unique);
  const variant = definition === null ? null : uniqueVariant(definition, instance!.picks);

  return variant === null ? item.icon : (item.variants?.[variant]?.icon ?? item.icon);
}

/** The options a link picks that the definition offers: a stale one is left out, its choice at its first option. */
export function knownPicks(definition: UniqueDefinition, picks: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(picks).filter(([choice, option]) => (definition.choices ?? []).some(({ id, options }) => id === choice && options.some((offered) => offered.id === option))),
  );
}

/** A jewel of a base as the sheet puts it in a jewel socket: rare, without mods. */
export function jewelOf(base: string): ItemInstance {
  return { base, rarity: 'rare', sockets: [] };
}

/**
 * The pick as the parts of an item, for item-core's `assembleItem`: a base of gear at its rarity, item level and quality
 * with the mods picked, or a unique the explorer defines at its picks; once the augments load, the augments and the
 * jewels picked for its sockets (none named: the base's sockets, empty).
 */
function partsOf(pick: ItemsPick & { item: string }, unique: boolean, augments: boolean, mods: ItemSource['mods']): ItemParts {
  return {
    ...(unique
      ? // A row a link names for a unique is checked against its definition's (unique-base for another).
        { unique: pick.item, picks: pick.picks, ...(pick.baseVariant !== null && { baseVariant: pick.baseVariant }) }
      : { base: pick.item, ...(pick.baseVariant !== null && { baseVariant: pick.baseVariant }), rarity: pick.rarity, itemLevel: pick.itemLevel, explicits: pick.mods }),
    enchants: enchantsOf(mods, pick),
    ...(pick.enchant !== null && { corrupted: true, twiceCorrupted: pick.twiceCorrupted }),
    mirrored: pick.mirrored,
    hinekorasLock: pick.hinekorasLock,
    foil: pick.foil,
    quality: pick.quality,
    // A kind goes with a quality: without one the pick keeps none.
    ...(pick.quality > 0 && pick.qualityType !== null && { qualityType: pick.qualityType }),
    ...(pick.sockets.length > 0 && { sockets: augments ? pick.sockets : pick.sockets.map(() => null) }),
    ...(augments && { jewels: pick.jewels.map((base) => (base === null ? null : { base, rarity: 'rare' as const })) }),
  };
}

/** The modifiers of a unique's own at the options picked, at the top of their rolls, whatever is in its sockets. */
function ownMods(source: ItemSource, definition: UniqueDefinition, picks: ItemsPick['picks']): readonly ItemMod[] {
  // Every definition of the explorer's has a mod among its explicits.
  return newUnique({ items: source.items, augments: {}, mods: source.mods, uniques: [definition] }, definition.unique, knownPicks(definition, picks)).explicits!;
}

/**
 * The unique's own modifiers with the Vaal ones picked in the place of theirs, at the top of their rolls, on an item
 * corrupted for them; nothing for a pick with none, or one whose modifiers the unique does not have.
 */
function vaalParts(source: ItemSource, { vaal, picks }: ItemsPick, definition: UniqueDefinition): Pick<ItemParts, 'corrupted' | 'explicits'> {
  const { mods } = source;
  const own = ownMods(source, definition, picks);

  if (!own.some(({ id }) => Object.hasOwn(vaal, id))) {
    return {};
  }

  return { corrupted: true, explicits: own.map((mod) => (Object.hasOwn(vaal, mod.id) ? { id: vaal[mod.id]!, values: (mods[vaal[mod.id]!]?.rolls ?? []).map(({ max }) => max) } : mod)) };
}

/** The pick put together: the item, or the problems that make it no item the game can have (a link edited by hand). */
export interface ItemAssembly {
  item: ItemInstance | null;
  problems: readonly ItemProblem[];
}

/**
 * The pick put together as item-core's `assembleItem` puts an item together, each part checked by the game's rules,
 * else what makes it no item the game can have: the mods (the rarity's slots, the base, families, the item level, their rolls), the quality,
 * the augments in its sockets (Cadigan's Epiphany destroys the sockets of gloves to make a jewel socket), the jewels. A
 * unique the explorer defines is made from its definition. Null for no pick, a name the data lacks and what takes no
 * mods (a unique without a definition: its base is unknown).
 */
export function itemAssembly(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): ItemAssembly | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;
  const definition = definitionOf(source, pick.item);

  if (item === null || (!craftable(item) && definition === null)) {
    return null;
  }

  const data = { items: source.items, augments: runes ?? {}, mods: source.mods, uniques: definition === null ? [] : [definition], modSources: modSources(source), bones: source.bones, qualityTypes: source.qualityTypes };

  try {
    const parts = partsOf({ ...pick, item: pick.item! }, definition !== null, runes !== null, source.mods);

    return { item: assembleItem(data, { ...parts, ...(definition !== null && vaalParts(source, pick, definition)) }), problems: [] };
  } catch (error) {
    // Anything else is a bug: only the parts' problems are the pick's.
    if (!(error instanceof ItemPartsError)) {
      throw error;
    }

    return { item: null, problems: error.problems };
  }
}

/** The pick as item-core's item, put together by {@link itemAssembly}; null as there. */
export function itemInstanceOf(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): ItemInstance | null {
  return itemAssembly(source, pick, runes)?.item ?? null;
}

/** What the item gives, stat by stat (item-core's itemStats); null without an item. */
export function itemStatsOf(source: ItemSource, instance: ItemInstance | null, runes: RuneData | null): ItemStat[] | null {
  const { items, mods, qualityTypes } = source;

  return instance === null ? null : itemStats({ items, mods, qualityTypes, augments: runes ?? {}, uniques: fittingUniques(source) }, instance);
}

/** What of the item gives a stat, in words: "explicit Strength1", "socket 2: Metadata/Items/SoulCores/RuneEnhance", "jewel 1: explicit Strength1". */
export function statSourceName(source: ItemStatSource): string {
  switch (source.kind) {
    case 'augment':
      return `socket ${source.socket + 1}: ${source.id}`;
    case 'jewel':
      return `jewel ${source.socket + 1}: ${statSourceName(source.source)}`;
    default:
      return `${source.kind} ${source.id}`;
  }
}

/** A modifier of a unique's own and the Vaal unique modifiers that can take its place. */
export interface VaalRow {
  own: string;
  label: string;
  options: { value: string; label: string }[];
}

/**
 * The own modifiers of a unique a Vaal one can take the place of, by item-core's rules (`assembleItem`: a Vaal unique, two
 * at most), and the ones that took it. Every Vaal unique modifier but those in the other rows is offered for each: the
 * data does not say which goes for which. What is in its sockets keeps none out: {@link withUnique} takes out what no
 * longer goes in.
 */
export function vaalRows(source: ItemSource, pick: ItemsPick, definition: UniqueDefinition): VaalRow[] {
  const bare = { ...pick, sockets: [], jewels: [] };

  const options = Object.entries(source.mods).flatMap(([id, mod]) => (isVaalUnique(mod) && mod.generationType === 'Unique' ? [{ value: id, label: mod.stats.join(' / ') }] : []));

  // One the item does not have yet, to ask item-core whether another goes on.
  const another = options.find(({ value }) => !Object.values(pick.vaal).includes(value))?.value;

  return ownMods(source, definition, pick.picks).flatMap(({ id }) => {
    const goes = Object.hasOwn(pick.vaal, id) || (another !== undefined && itemInstanceOf(source, { ...bare, vaal: { ...pick.vaal, [id]: another } }) !== null);
    const elsewhere = Object.entries(pick.vaal).flatMap(([other, value]) => (other === id ? [] : [value]));

    return goes ? [{ own: id, label: source.mods[id]!.stats.join(' / '), options: options.filter(({ value }) => value === pick.vaal[id] || !elsewhere.includes(value)) }] : [];
  });
}

/**
 * The pick of a unique with other options of its definition or other Vaal modifiers, and what still goes with them: the
 * Vaal modifiers in the place of one it has now, and the augments that go in its sockets now, as a modifier may be what
 * lets one in (Atziri's Splendour's soul cores as gloves').
 */
export function withUnique(source: ItemSource, pick: ItemsPick, change: Partial<Pick<ItemsPick, 'picks' | 'vaal'>>, definition: UniqueDefinition, runes: RuneData | null): ItemsPick {
  const changed = { ...pick, ...change };
  const own = ownMods(source, definition, changed.picks);
  const bare = { ...changed, vaal: Object.fromEntries(Object.entries(changed.vaal).filter(([id]) => own.some((mod) => mod.id === id))), jewels: [], notable: null };
  const sockets = pick.sockets.reduce<ItemsPick['sockets']>((kept, name, at) => {
    const next = kept.map((held, i) => (i === at ? name : held));

    return itemInstanceOf(source, { ...bare, sockets: next }, runes) === null ? kept : next;
  }, pick.sockets.map(() => null));

  return refitted(source, { ...bare, sockets, jewels: pick.jewels, notable: pick.notable }, runes);
}

/**
 * The augments that go in the item's socket at `index` by item-core's `socketProblem` (the game's rules), in runes.json's
 * order, and the one it holds: in an item corrupted since, one that would not go in now.
 */
export function socketOptions(source: ItemSource, runes: RuneData, item: ItemInstance, index: number): string[] {
  return Object.keys(runes).filter((id) => id === item.sockets[index] || socketProblem({ items: source.items, augments: runes, mods: source.mods }, item, index, id) === null);
}

/** The jewels that go in the item's jewel socket at `index` by item-core's `jewelProblem` (the game's rules), by base, in items.json's order. */
export function jewelOptions(source: ItemSource, runes: RuneData, item: ItemInstance, index: number): string[] {
  return Object.keys(source.items).filter((base) => jewelProblem({ items: source.items, augments: runes, mods: source.mods }, item, index, jewelOf(base)) === null);
}

/**
 * The marks the mod at `at` can have on the item, by item-core's rules (`assembleItem`), `null` for none and its own among
 * them: a fractured mod above the item level cannot go without. An item that takes no mods (a link's) has its own alone.
 */
export function markOptions(source: ItemSource, pick: ItemsPick, at: number, runes: RuneData | null = null): (Mark | null)[] {
  const own = markOf(pick.mods[at]!);

  return [null, ...(Object.keys(MARKS) as Mark[])].filter((mark) => {
    const mods = pick.mods.map((mod, i) => (i === at ? withMark(mod, mark) : mod));

    return mark === own || itemAssembly(source, { ...pick, mods }, runes)?.problems.length === 0;
  });
}

/** Whether a mod of the pick is marked desecrated: what mod-extractor's `addableMods` cannot tell from its id. */
export function marksDesecrated({ mods }: ItemsPick): boolean {
  return mods.some(({ desecrated }) => desecrated === true);
}

/** The picked mods the data has: a key from an older extract, or a typo in the URL, is left out. */
export function knownMods(source: ItemSource, mods: readonly PickedMod[]): PickedMod[] {
  return mods.filter(({ id, values }) => Object.hasOwn(source.mods, id) && source.mods[id]!.rolls.length === values.length);
}

/** The item without a notable the sheet cannot name yet: the tree that names it is still loading. */
function named(item: ItemInstance, passives: Passives | null): ItemInstance {
  return passives === null && item.enchants !== undefined ? { ...item, enchants: item.enchants.filter(({ id }) => id !== INSTILLED_MOD) } : item;
}

/**
 * What buildTooltip is given for the pick: item-core's item with the mods put on it, as tooltip-core's
 * `itemInstanceInput` makes it (a unique or what takes no mods, its entry alone; a pick that makes no item the game can
 * have, its base as it drops), with only the mods it names and has
 * and the description blocks their stats need (picked with ggpk's `pickStatDescriptions`, so the panel shows them, not
 * the whole files), the item level, the advanced view and the ladders it counts tiers over; with the gems loaded, those
 * a unique's definition names as skills it grants. Null for a name the data lacks.
 */
export function itemInput(source: ItemSource, pick: ItemsPick, runes: RuneSource | null = null, gems: GemSource | null = null, passives: Passives | null = null): ItemInput | null {
  const item = pick.item !== null && Object.hasOwn(source.items, pick.item) ? source.items[pick.item]! : null;

  if (item === null) {
    return null;
  }

  // The base's implicits: what an item without an instance shows.
  const mods = Object.fromEntries(item.implicits.flatMap((id) => (Object.hasOwn(source.mods, id) ? [[id, source.mods[id]!]] : [])));
  const stats = Object.values(mods).flatMap((mod) => mod.rolls.map((roll) => roll.stat));
  const descriptions = pickStatDescriptions(statIndexOf(source.descriptions), stats);
  // item-core's item, put together from the pick (assembleItem): the mods on it, its quality, the augments and jewels
  // in its sockets, a unique's from its definition. A pick that makes no item the game can have shows its base.
  const assembly = itemAssembly(source, pick, runes?.runes ?? null);
  const instance = assembly?.item ? named(assembly.item, passives) : null;
  // An item: the records it reads, tooltip-core's instanceData, its augments' lines summed with its mods by both
  // description files, and a unique's definition (its ranges, its text lines).
  const made =
    instance === null
      ? // What takes no mods (a unique, a base of no gear) still takes the quality its base does, as the chip sets it.
        { kind: 'item' as const, name: pick.item!, item, mods, descriptions, ...(assembly === null && pick.quality > 0 && qualityOf(item) > 0 && { quality: pick.quality }) }
      : itemInstanceInput(
          instanceData(
            {
              items: source.items,
              augments: runes?.runes ?? {},
              mods: source.mods,
              descriptions: runes === null ? source.descriptions : [source.descriptions, runes.descriptions],
              uniques: fittingUniques(source),
              qualityTypes: source.qualityTypes,
              // What names an instilled notable, once the tree loads.
              ...(passives !== null && { passives }),
              // What names a skill a unique's definition gives (Grasp of Undeath's Mana Drain), once the gems load.
              ...(gems !== null && { gems: gems.gems }),
            },
            [instance],
          ),
          instance,
        )!;

  return { ...made, modLadders: source.ladders, bones: source.bones, itemLevel: pick.itemLevel, ...(pick.advanced && { advanced: true }) };
}

/** The pick as a socket of the passive tree holds it (tooltip-core's `jewelInfo`), null for what is not a jewel. */
export function treeJewel(source: ItemSource, tooltips: TooltipData, instance: ItemInstance | null): JewelInfo | null {
  if (instance === null) {
    return null;
  }

  const { items, mods, descriptions, qualityTypes } = source;

  return jewelInfo({ items, augments: {}, mods, descriptions, qualityTypes, uniques: fittingUniques(source) }, tooltips, instance);
}

/** The sources of each mod data, made once. */
const SOURCES = new WeakMap<object, ModSource[]>();

/**
 * The ways mods go on items their spawn weights keep them off that the explorer gives item-core and the mod rules:
 * the essences', the Genesis Tree's, the Liquid Emotions' and those of a Martial Artist's Fists of Stone (mod-extractor's
 * `essenceSources`, `genesisTreeSources`, `liquidEmotionSources` and `stonefistSources`, from the game's data). An app
 * adds its own (#12: mods seen on trade); the explorer has none of its own.
 */
export function modSources(source: ItemSource): ModSource[] {
  const known = SOURCES.get(source.mods);

  if (known !== undefined) {
    return known;
  }

  const sources = [...essenceSources(source.mods), ...genesisTreeSources(source.mods), ...liquidEmotionSources(source.mods), ...stonefistSources(source.mods)];

  SOURCES.set(source.mods, sources);

  return sources;
}

/** A mod as an option to put on the item: its key and what the option reads, its tier as the game counts it first. */
export interface ModOption {
  id: string;
  label: string;
}

/**
 * The most prefixes and suffixes the picked base takes at the picked rarity (item-core's `affixLimits`): its rarity's,
 * with what its implicits, the explicits picked and the augments in the item made (`instance`) allow (a Dusk Amulet's
 * 4 + 2 on a rare, Serle's Triumph's one suffix more, a rare jewel's 2 + 2). None on a normal item.
 */
export function pickLimits(source: ItemSource, item: Item, pick: ItemsPick, runes: RuneData | null = null, instance: ItemInstance | null = null): AffixLimits {
  const row = shownBase(source, item, pick);
  // Its explicits picked count too: a mod that allows one more prefix.
  const read: ItemInstance = {
    base: pick.item!,
    ...(row !== item && { baseVariant: pick.baseVariant! }),
    rarity: pick.rarity,
    sockets: instance?.sockets ?? [],
    explicits: knownMods(source, pick.mods),
    // A corrupted rare jewel takes more.
    corrupted: pick.enchant !== null,
  };

  return affixLimits({ items: source.items, mods: source.mods, augments: runes ?? {} }, read, pick.rarity);
}

/**
 * The prefixes or suffixes that can still go on the item, by mod-extractor's `addableMods` (the game's rules), each
 * labelled with its tier (`gameTier`) and its lines, by group and best tier first. The item's tags are item-core's
 * `itemTags`: its row's, and once the augments load, those the augments in the item made (`instance`) give it (a warping
 * rune's `soul`).
 */
export function modOptions(
  source: ItemSource,
  item: Item,
  pick: ItemsPick,
  type: 'Prefix' | 'Suffix',
  runes: RuneData | null = null,
  instance: ItemInstance | null = null,
): ModOption[] {
  if (pick.rarity === 'normal') {
    return [];
  }

  const ids = knownMods(source, pick.mods).map(({ id }) => id);
  // The row of the base's name picked, with the tags the mods roll on.
  const row = shownBase(source, item, pick);
  // The row read (none for a row the data lacks: the base shown), and the augments in the item made: not one its socket
  // does not let in, nor one Cadigan's Epiphany destroyed.
  const read: ItemInstance = { base: pick.item!, ...(row !== item && { baseVariant: pick.baseVariant! }), rarity: pick.rarity, sockets: instance?.sockets ?? [] };
  const base = { ...row, base: pick.item!, tags: itemTags({ items: source.items, augments: runes ?? {}, mods: source.mods }, read) };

  const sources = modSources(source);

  return addableMods(base, source.mods, ids, { rarity: pick.rarity, itemLevel: pick.itemLevel, limits: pickLimits(source, item, pick, runes, instance), sources, bones: source.bones, desecrated: marksDesecrated(pick) })
    .filter((id) => source.mods[id]!.generationType === type)
    .map((id) => {
      const mod = source.mods[id]!;
      const tier = gameTier(base, source.ladders, id, source.bones);
      // A mod that does not roll here, or not at this item level, goes on by desecration, a Bloodmark or a source: named after its lines.
      const by = canRoll(base, mod) && fitsItemLevel(base, id, mod, pick.itemLevel)
        ? undefined
        : isDesecrated(mod)
          ? 'desecrated'
          : isBloodforged(mod)
            ? 'bloodforged'
            : sources.find((each) => each.mod === id && sourceFits(base, each))!.source;

      return { id, mod, tier, by, group: mod.group ?? '', rank: tier ?? Infinity };
    })
    .sort((a, b) => a.group.localeCompare(b.group) || a.rank - b.rank)
    .map(({ id, mod, tier, by }) => ({ id, label: `${tier === null ? '' : `T${tier} · `}${mod.stats.join(' / ')}${by === undefined ? '' : ` · ${by}`}` }));
}

/** The mod with each roll at the top of its range: what a mod picked by hand starts at. A Bloodforged one is always fractured. */
export function topMod(id: string, mod: Mod): PickedMod {
  return { id, values: mod.rolls.map(({ max }) => max), ...(isBloodforged(mod) && { fractured: true }) };
}

/**
 * The pick after a change of its base, its sockets or its corruption, with what still goes on it: the mods
 * ({@link fittingMods}) and the notable, where it can still be instilled. The notable stays until the augments load, one of
 * which may let it on.
 */
export function refitted(source: ItemSource, pick: ItemsPick, runes: RuneData | null): ItemsPick {
  const plain = { ...pick, notable: null };
  const fitted = { ...plain, mods: fittingMods(source, plain, runes) };

  return runes === null || takesNotable(source, fitted, itemInstanceOf(source, fitted, runes), runes) ? { ...fitted, notable: pick.notable } : fitted;
}

/**
 * The pick with these augments in its sockets: a warping rune taken out takes the mods of its tag with it, a
 * Raven-Touched Shard the notable it let on.
 */
export function withAugmentsPicked(source: ItemSource, pick: ItemsPick, sockets: ItemsPick['sockets'], runes: RuneData): ItemsPick {
  return refitted(source, { ...pick, sockets }, runes);
}

/** The most sockets the pick may have with that corruption's mod or none (item-core's `socketLimit`); any number for what makes no item. */
function mostSockets(source: ItemSource, pick: ItemsPick, enchant: string | null): number {
  const bare = itemInstanceOf(source, { ...pick, enchant: null, notable: null, quality: 0, mods: [], sockets: [], jewels: [] });

  if (bare === null) {
    return Infinity;
  }

  const marked: ItemInstance = { ...bare, corrupted: enchant !== null, enchants: enchantsOf(source.mods, { enchant, notable: null }) };

  return socketLimit({ items: source.items, mods: source.mods, uniques: fittingUniques(source) }, marked);
}

/**
 * The pick with another corruption's mod or none: its augments stay, as they went in before, but for those of a socket it
 * no longer has (a link's third on an item corrupted no more, item-core's `socketLimit`), and the mods
 * and the notable that no longer go on go. Without a corruption there is no second one.
 */
export function withCorruption(source: ItemSource, pick: ItemsPick, enchant: string | null, runes: RuneData | null): ItemsPick {
  return refitted(source, { ...pick, enchant, twiceCorrupted: enchant !== null && pick.twiceCorrupted, sockets: pick.sockets.slice(0, mostSockets(source, pick, enchant)) }, runes);
}

/**
 * The picked mods that still go on the item at its rarity and item level, as item-core's `assembleItem` keeps them by
 * the game's rules, each in turn and in order: a rare made magic keeps its first prefix and its first suffix, a lower
 * item level drops the mods above it, a normal item none.
 */
export function fittingMods(source: ItemSource, pick: ItemsPick, runes: RuneData | null = null): PickedMod[] {
  const data = { items: source.items, augments: runes ?? {}, mods: source.mods, modSources: modSources(source), bones: source.bones };
  // The augments picked, once they load: a warping rune gives the item a tag its mods may need.
  const sockets = runes === null ? {} : { sockets: pick.sockets };
  const fits = (explicits: readonly PickedMod[]): boolean => {
    try {
      assembleItem(data, { base: pick.item!, ...(pick.baseVariant !== null && { baseVariant: pick.baseVariant }), rarity: pick.rarity, itemLevel: pick.itemLevel, corrupted: pick.enchant !== null, explicits, ...sockets });

      return true;
    } catch (error) {
      // Anything else is no problem of the mods: a bug, thrown as it is.
      if (!(error instanceof ItemPartsError)) {
        throw error;
      }

      // Only the last mod's own problems: the item's others (its item level, its rarity) keep no mod out.
      return !error.problems.some((problem) => problem.part === 'explicit' && problem.index === explicits.length - 1);
    }
  };

  // Each in turn: a mod is kept where it goes on the item after those kept before it.
  return pick.mods.reduce<PickedMod[]>((kept, mod) => (fits([...kept, mod]) ? [...kept, mod] : kept), []);
}
