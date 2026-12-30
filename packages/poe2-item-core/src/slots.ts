/** Which of an augment's slots apply to a base: what its effects do on that item, and the tags they give it. */

import { baseRow } from './bases.js';
import { own } from './own.js';
import { raisedValue } from './raise.js';
import { modStats } from './stats.js';
import type { AugmentStat, CoreAugment, CoreBase, CoreMod, ItemInstance } from './types.js';

/** The item class flag of armour: the gear jewellery socketable as other gear takes augments as. */
const ARMOUR = 'ARMOUR';

/** What of a base says which augments' slots apply to it, and its tags. */
export type SlotBase = Pick<CoreBase, 'itemClass' | 'classFlags' | 'socketsAs' | 'implicits' | 'tags'>;

/** What of an augment says what it does to the item it is in. */
export type AugmentEffects = Pick<CoreAugment, 'slotClasses' | 'slotFlags' | 'type' | 'effectStat' | 'effectStats'>;

/** The data an item's augments are read against: its base and its mods (what it takes augments as). */
export interface SlotData {
  items: Readonly<Record<string, SlotBase & { baseVariants?: readonly (SlotBase & { id: string })[] | null }>>;
  mods?: Readonly<Record<string, CoreMod>>;
}

/** "This item gains bonuses from Socketed Items as though it was a Shield" (Darkness Enthroned): the gear it is in place of its own. */
const SOCKETABLE_AS_IF = /^local_item_benefit_socketable_as_if_([a-z_]+)$/;

/**
 * "This item gains bonuses from Socketed Soul Cores as though it was also a Helmet" (Atziri's Splendour): the kind of
 * augment, as rune-extractor's `type` in snake case, and the gear it is beside its own.
 */
const GAINS_AS_WELL = /^local_([a-z_]+)_gain_benefits_from_([a-z_]+)_as_well$/;

/**
 * The gear those stats name, by the item classes and the class flags its augments go by. No table links the two. A shield
 * is of no kind: the data does not say which, so a slot of one kind ("Parrying Shields") does not apply.
 */
const GEAR: Readonly<Record<string, { itemClasses: readonly string[]; classFlags: readonly string[] }>> = {
  helmet: { itemClasses: ['Helmet'], classFlags: [ARMOUR] },
  body_armour: { itemClasses: ['Body Armour'], classFlags: [ARMOUR] },
  gloves: { itemClasses: ['Gloves'], classFlags: [ARMOUR] },
  boots: { itemClasses: ['Boots'], classFlags: [ARMOUR] },
  shield: { itemClasses: ['TowerShield', 'Targe', 'CrestShield', 'Buckler'], classFlags: [ARMOUR] },
  sceptre: { itemClasses: ['Sceptre'], classFlags: [] },
};

/**
 * The slots of an augment that apply to a base, in the augment's order: those whose item classes take the base's class
 * (rune-extractor's `slotClasses`), those whose flag the class has (`slotFlags`: "Martial Weapon" a `WEAPON`, "Armour"
 * an `ARMOUR`), and one that names neither ("All Equipment"), which applies to any.
 */
export function augmentSlots(base: SlotBase, augment: AugmentEffects): string[] {
  // Jewellery socketable as other gear takes augments as that gear, which is armour.
  const as = base.socketsAs ?? null;
  const itemClass = as ?? base.itemClass;
  const classFlags = as !== null ? [ARMOUR] : (base.classFlags ?? []);

  return slotsFor((classes) => itemClass !== null && classes.includes(itemClass), classFlags, augment);
}

/** The augment's slots whose classes are taken or whose flag is one of the flags, and those that name neither. */
function slotsFor(takes: (classes: readonly string[]) => boolean, classFlags: readonly string[], augment: AugmentEffects): string[] {
  return Object.keys(augment.slotClasses).filter((slot) => {
    // A key of the record.
    const classes = augment.slotClasses[slot]!;
    const flag = augment.slotFlags[slot] ?? null;

    if (classes.length === 0 && flag === null) {
      return true;
    }

    return takes(classes) || (flag !== null && classFlags.includes(flag));
  });
}

/** The slots of an augment on the gear a stat names. */
function gearSlots(word: string, stat: string, augment: AugmentEffects): string[] {
  const gear = own(GEAR, word);

  if (gear === undefined) {
    throw new Error(`${stat} names gear item-core does not know: ${word}`);
  }

  return slotsFor((classes) => gear.itemClasses.every((itemClass) => classes.includes(itemClass)), gear.classFlags, augment);
}

/**
 * The slots of an augment that apply to an item, in the augment's order: its base's ({@link augmentSlots}), or those of
 * the gear its mods say it gains bonuses as in its place ("as though it was a Shield", Darkness Enthroned), and beside
 * them those of the gear its mods add for the augment's kind ("Socketed Soul Cores as though it was also a Helmet",
 * Atziri's Splendour). Without `data.mods`, its base's alone; none for a base the data lacks.
 * @throws For a stat that names gear of no kind known here.
 */
export function itemAugmentSlots(data: SlotData, item: ItemInstance, augment: AugmentEffects): string[] {
  const base = baseRow(data, item);

  if (base === undefined) {
    return [];
  }

  const stats = modStats(data, item, base).map(({ stat }) => stat);
  const kind = (augment.type ?? '').toLowerCase().replace(/ /g, '_');
  const instead = stats.flatMap((stat) => {
    const word = SOCKETABLE_AS_IF.exec(stat)?.[1];

    return word === undefined ? [] : [gearSlots(word, stat, augment)];
  });
  const beside = stats.flatMap((stat) => {
    const [, augmentKind, word] = GAINS_AS_WELL.exec(stat) ?? [];

    return word === undefined || augmentKind !== kind ? [] : [gearSlots(word, stat, augment)];
  });
  const slots = [...(instead.length > 0 ? instead : [augmentSlots(base, augment)]), ...beside].flat();

  return Object.keys(augment.slotClasses).filter((slot) => slots.includes(slot));
}

/** "Increased effect of Socketed Augment Items": raises augments of every kind. */
const EVERY_KIND = 'local_socketed_items_effect_+%';

/**
 * How much the item's mods raise the effect of an augment in its sockets, in percent: "increased effect of Socketed Augment
 * Items", and that of the augment's kind (`effectStat`: "increased effect of Socketed Runes"), the two added up (no item
 * seen has both). `stats` are those of the item's own mods with their values.
 */
export function augmentEffect(stats: Iterable<{ stat: string; value: number }>, augment: Pick<CoreAugment, 'effectStat'>): number {
  return [...stats].reduce((sum, { stat, value }) => (stat === EVERY_KIND || stat === augment.effectStat ? sum + value : sum), 0);
}

/**
 * An augment's stats raised by that many percent, each value's fraction dropped, a negative one's too (-20 by 28% is -25).
 * A value the game never scales (`scalable: false`: Legacy of Northpaw's critical hit chance) stays. Each augment is raised alone, before they are summed: six Soul Cores of Azcapa of 10% with 16% more give 66% in the
 * game, not 69%.
 */
export function raisedStats(stats: readonly AugmentStat[], effect: number): { stat: string; value: number }[] {
  return stats.map((each) => ({ stat: each.stat, value: raisedValue(each, each.value, effect) }));
}

/** The stats an augment gives an item, for the slots of its effects that apply ({@link itemAugmentSlots}), as the augment has them: nothing raises them yet. */
export function appliedStats(data: SlotData, item: ItemInstance, augment: AugmentEffects): AugmentStat[] {
  if (augment.effectStats === undefined) {
    return [];
  }

  const slots = itemAugmentSlots(data, item, augment);

  return augment.effectStats.flatMap((entry) => (slots.includes(entry.slot) ? entry.stats : []));
}

/**
 * Each stat the augments in an item's sockets give it, with its value, for the slots of theirs that apply
 * ({@link itemAugmentSlots}), in socket order; a stat two of them give comes twice. None without `data.augments`. The
 * values are the augments' own, not raised by the item's mods ({@link augmentEffect}): the limits read them, and no item
 * seen in the game says whether a limit is raised.
 */
export function augmentStats(data: SlotData & { augments?: Readonly<Record<string, AugmentEffects>> }, item: ItemInstance): { stat: string; value: number }[] {
  return item.sockets.flatMap((name) => {
    const augment = name === null ? undefined : own(data.augments, name);

    return augment === undefined ? [] : appliedStats(data, item, augment).map(({ stat, value }) => ({ stat, value }));
  });
}

/**
 * The tags augments give an item of the base: those of their slots that apply to it (rune-extractor's `itemTags`, a
 * warping rune's `soul` on a body armour), each once. A name the data lacks gives none.
 */
export function augmentTags(augments: Readonly<Record<string, CoreAugment>>, base: CoreBase, names: readonly (string | null)[]): string[] {
  return tagsOf(augments, names, (augment) => augmentSlots(base, augment));
}

/** The tags the augments named give for the slots of theirs that apply, each once. */
function tagsOf(augments: Readonly<Record<string, CoreAugment>>, names: readonly (string | null)[], slotsOf: (augment: CoreAugment) => string[]): string[] {
  const tags = names.flatMap((name) => {
    const augment = name === null ? undefined : own(augments, name);

    if (augment?.itemTags === undefined) {
      return [];
    }

    const slots = slotsOf(augment);

    return augment.itemTags.flatMap(({ slot, tags: given }) => (slots.includes(slot) ? given : []));
  });

  return [...new Set(tags)];
}

/**
 * The tags an item carries, which a mod's spawn weights read (mod-extractor's `canRoll`, `goesOn`): its base's
 * (item-extractor's `tags`, of the row it names) and those the augments in its sockets give it for its slots ({@link itemAugmentSlots}:
 * Medved's Tending gives a body armour `soul`, and the Soul mods roll on it). Empty for a base the data does not have.
 */
export function itemTags(data: SlotData & { augments: Readonly<Record<string, CoreAugment>> }, item: ItemInstance): string[] {
  const base = baseRow(data, item);

  return base === undefined ? [] : [...new Set([...(base.tags ?? []), ...tagsOf(data.augments, item.sockets, (augment) => itemAugmentSlots(data, item, augment))])];
}
