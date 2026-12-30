/**
 * The items a character wears, by the game's rules: which slot takes which item, what goes beside a two-handed weapon,
 * how many charm slots the belt opens. No geometry: where a slot is drawn is `@poe2-toolkit/paperdoll-scene`'s.
 */

import { augmentStats, uniqueDefinition, uniqueVariant } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';

import type { DollItem, DollSlot, Equipment, OffHandRule, PaperdollCoreData, SlotProblem, UnshownItem, WornEquipment, WornItem, WornOptions, WornSlot } from './types.js';

/** The stats of a belt's own charm slots: "Has 2 Charm Slots", "Has +1 Charm Slot". */
const BELT_CHARM_SLOTS: readonly string[] = ['local_charm_slots', 'local_additional_charm_slots'];

/** The character's "+1 Charm Slot", on any item. */
const MORE_CHARM_SLOTS = 'num_charm_slots';

/**
 * The most charm slots: the game's panel has a frame of six (seen on a screenshot), and no larger one. Its `Charm` keyword
 * still says "capped at 3".
 */
const MAX_CHARM_SLOTS = 6;

/** The entry of a name, own keys only: a name such as `toString` must not find the prototype. */
function own<T>(record: Readonly<Record<string, T>>, name: string): T | undefined {
  return Object.hasOwn(record, name) ? record[name] : undefined;
}

/** An item with its base's data and its art, a unique's own; `null` for one the data does not have. */
function resolve(data: PaperdollCoreData, item: ItemInstance): WornItem | null {
  const entry = own(data.items, item.base);
  // The row of the base's name the item names, in place of the base (a Two-Stone Ring of its own art).
  const base = item.baseVariant === undefined ? entry : entry?.baseVariants?.find((variant) => variant.id === item.baseVariant);
  const unique = item.unique !== undefined ? own(data.items, item.unique) : undefined;

  if (base === undefined || (item.unique !== undefined && unique === undefined)) {
    return null;
  }

  // The art an option of the unique's definition picks (Grand Spectrum's Emerald), else its own.
  const definition = unique === undefined ? undefined : uniqueDefinition(data, item.unique!);
  let variant: number | null = null;

  try {
    variant = definition === undefined ? null : uniqueVariant(definition, item.picks);
  } catch {
    // Picks its definition no longer offers: no item to wear, its slot says so (`unknown`).
    return null;
  }

  const image = variant === null ? (unique ?? base).icon : (unique!.variants?.[variant]?.icon ?? unique!.icon);

  return { item, base, image };
}

function slotOf(data: PaperdollCoreData, slotId: string): DollSlot | undefined {
  return data.layout.slots.find((slot) => slot.id === slotId);
}

/** The two-handed classes Giant's Blood wields in one hand. */
const GIANTS_BLOOD_CLASSES: readonly string[] = ['Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace'];

const has = (rules: readonly OffHandRule[], rule: OffHandRule): boolean => rules.includes(rule);
const classOf = (base: DollItem): string => base.itemClass ?? '';

/**
 * Whether a slot takes a base: its `inventoryType` (and item class, for a flask or a charm), a one-hand weapon in the off
 * hand, and with Giant's Blood a two-handed sword, axe or mace there too.
 */
function fits(slot: DollSlot, base: DollItem, rules: readonly OffHandRule[]): boolean {
  if (slot.inventoryType === 'Offhand' && base.classFlags?.includes('ONE_HAND') === true) {
    return true;
  }

  if (slot.inventoryType === 'Offhand' && has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(classOf(base))) {
    return true;
  }

  return base.inventoryType === slot.inventoryType && (slot.itemClasses === undefined || slot.itemClasses.includes(base.itemClass ?? ''));
}

/**
 * Whether the slot takes the item, by the slot's `inventoryType` against the item's base's (item-extractor's, from its
 * template), the item class where the slot names some (a life flask, a charm), and a one-hand weapon (its class's
 * `ONE_HAND` flag) in an off hand slot too; with Giant's Blood among `rules`, a two-handed sword, axe or
 * mace there too. What the main hand allows beside it (nothing beside a two-handed weapon) is {@link wornEquipment}'s. A unique
 * goes where its base goes. `false` for a slot or an item the data does not have.
 */
export function slotTakes(data: PaperdollCoreData, slotId: string, item: ItemInstance, rules: readonly OffHandRule[] = []): boolean {
  const slot = slotOf(data, slotId);
  const resolved = resolve(data, item);

  return slot !== undefined && resolved !== null && fits(slot, resolved.base, rules);
}

/** Whether a two-handed main hand leaves its off hand slot to anything: a bow a quiver, and what a passive lets in. */
function leavesOffHand(main: DollItem, rules: readonly OffHandRule[]): boolean {
  const kind = classOf(main);

  return (
    kind === 'Bow' ||
    (has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(kind)) ||
    (has(rules, 'lordOfTheWilds') && kind === 'Talisman') ||
    (has(rules, 'instrumentsOfPower') && kind === 'Staff')
  );
}

/** The one-hand weapons that "cannot be Dual Wielded" by the game's keywords (`KeywordPopups` `Wand`, `Spear`, `Flail`). */
const NOT_DUAL_WIELDED: readonly string[] = ['Wand', 'Spear', 'Flail'];

const SCEPTRE = 'Sceptre';
const CLAW = 'Claw';

/**
 * Whether the game lets the off hand hold `off` beside a main hand that leaves it free:
 *
 * - a claw goes with another claw and with nothing else ("Claws can be Dual Wielded with another Claw, but cannot be
 *   combined with other equipped items in the off hand");
 * - a sceptre goes with any other weapon, in either hand, but another sceptre;
 * - two other weapons go together when both can be dual wielded;
 * - a shield or a focus goes beside any other weapon, a quiver beside none (a bow's only).
 *
 * The claw is by the game's text alone, the rest was tried in the game (1.0.1.2.2), a flail aside.
 */
function goTogether(main: DollItem, off: DollItem): boolean {
  const kinds = [classOf(main), classOf(off)];

  if (kinds.includes(CLAW)) {
    return kinds.every((kind) => kind === CLAW);
  }

  if (off.inventoryType !== 'Weapon') {
    return classOf(off) !== 'Quiver';
  }

  return kinds.includes(SCEPTRE) ? kinds[0] !== kinds[1] : !kinds.some((kind) => NOT_DUAL_WIELDED.includes(kind));
}

/** Whether an off hand may hold `off` beside a one-hand main hand or none: alone, anything but a quiver. */
function allowedBesideOneHand(main: DollItem | null, off: DollItem): boolean {
  return main === null ? classOf(off) !== 'Quiver' : goTogether(main, off);
}

/** Whether an off hand may hold `off` beside a two-handed main hand: a bow a quiver, else what a passive's text lets in. */
function allowedBeside(main: DollItem, off: DollItem, offItem: ItemInstance, rules: readonly OffHandRule[]): boolean {
  const [kind, other] = [classOf(main), classOf(off)];

  return (
    (kind === 'Bow' && other === 'Quiver') ||
    (has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(kind) && goTogether(main, off)) ||
    (has(rules, 'lordOfTheWilds') && kind === 'Talisman' && other === 'Sceptre' && offItem.rarity !== 'unique') ||
    (has(rules, 'instrumentsOfPower') && kind === 'Staff' && other === 'Focus') ||
    (has(rules, 'arcaneArchery') && kind === 'Bow' && other === 'Wand')
  );
}

/**
 * The sum of the item's mods on `stats`, its base's implicits among them: as rolled where given, else at the top of their
 * range; and of the augments in its sockets (Rune of Liberation's "+1 Charm Slot").
 */
function statSum(data: PaperdollCoreData, { item, base }: WornItem, stats: readonly string[]): number {
  const implicits = base.implicits.map((id) => ({ id, values: item.implicits?.find((mod) => mod.id === id)?.values }));

  const rolled = [...implicits, ...(item.explicits ?? []), ...(item.enchants ?? [])].flatMap(({ id, values }) =>
    (own(data.mods, id)?.rolls ?? []).map((roll, index) => ({ stat: roll.stat, value: values?.[index] ?? roll.max })),
  );

  return [...rolled, ...augmentStats(data, item)].reduce((sum, { stat, value }) => (stats.includes(stat) ? sum + value : sum), 0);
}

/**
 * How many charm slots a belt opens: those of its base's implicits ("Has (1-3) Charm Slots") and of its explicits and
 * enchantments ("Has +1 Charm Slot", "+1 Charm Slot"), as rolled in the item's `implicits`, `explicits` and `enchants`,
 * and those the augments in its sockets add, 6 at most, all the panel holds. An implicit without a value given counts at the
 * top of its range. `0` without a belt or for one the data does not have. What other items and passives add is
 * {@link wornEquipment}'s.
 */
export function charmSlots(data: PaperdollCoreData, belt: ItemInstance | undefined): number {
  const resolved = belt !== undefined ? resolve(data, belt) : null;

  return resolved === null ? 0 : Math.min(MAX_CHARM_SLOTS, statSum(data, resolved, [...BELT_CHARM_SLOTS, MORE_CHARM_SLOTS]));
}

/**
 * The charm slots the character has: the belt's, and each "+1 Charm Slot" of the passives and of the other items worn. An
 * item its slot does not take, a blocked off hand and one in a slot the character has not are not worn, and add none. One
 * weapon set is held at a time, so of the sets the one that adds the most counts, not all of them together.
 */
function openedCharmSlots(data: PaperdollCoreData, worn: readonly { slot: DollSlot; item: WornItem }[], passives: number): number {
  const ofSet = (set: DollSlot['weaponSet']) =>
    worn
      .filter(({ slot }) => slot.weaponSet === set)
      .reduce((sum, { slot, item }) => sum + (slot.id === 'Belt1' ? charmSlots(data, item.item) : statSum(data, item, [MORE_CHARM_SLOTS])), 0);

  return Math.min(MAX_CHARM_SLOTS, passives + ofSet(undefined) + Math.max(ofSet(1), ofSet(2), ofSet(3)));
}

/** The stats of an item's mods that let an off hand beside a two-handed weapon, as a passive does: The Bringer of Rain's. */
const ITEM_RULES: Readonly<Record<string, OffHandRule>> = {
  can_wield_2h_axe_sword_mace_in_one_hand: 'giantsBlood',
  keystone_giants_blood: 'giantsBlood',
};

/**
 * The off hand rules the worn items give, each once: The Bringer of Rain's "You can wield Two-Handed Axes, Maces and
 * Swords in one hand" is Giant's Blood, by the stat of its mod. An item counts where its slot takes it, by its implicits,
 * explicits and enchantments; a mod the data lacks gives none. {@link wornEquipment} adds them to the character's own;
 * {@link slotTakes} reads one item alone, so give it these too.
 */
export function equipmentOffHandRules(data: PaperdollCoreData, equipment: Equipment): OffHandRule[] {
  const rules = data.layout.slots.flatMap((slot) => {
    const item = equipment[slot.id];
    const resolved = item === undefined ? null : resolve(data, item);

    if (resolved === null || !fits(slot, resolved.base, [])) {
      return [];
    }

    return [...(resolved.item.implicits ?? []), ...(resolved.item.explicits ?? []), ...(resolved.item.enchants ?? [])].flatMap(({ id }) =>
      (own(data.mods, id)?.rolls ?? []).flatMap(({ stat }) => own(ITEM_RULES, stat) ?? []),
    );
  });

  return [...new Set(rules)];
}

/** A set's main hand weapon, where its slot takes it: what its off hand sits beside. */
function mainHand(data: PaperdollCoreData, equipment: Equipment, set: number, rules: readonly OffHandRule[]): WornItem | null {
  const slot = slotOf(data, `Weapon${set}`);
  const item = slot === undefined ? undefined : equipment[slot.id];
  const main = item === undefined ? null : resolve(data, item);

  return main !== null && fits(slot!, main.base, rules) ? main : null;
}

/** What an off hand slot is beside its main hand: whether its item is blocked, whether it takes nothing at all, and a two-handed weapon's ghost. */
interface BesideMainHand {
  itemBlocked: boolean;
  blocked: boolean;
  ghost: WornItem | null;
}

function besideMainHand(main: WornItem | null, off: WornItem | null, empty: boolean, rules: readonly OffHandRule[]): BesideMainHand {
  if (main === null || main.base.twoHanded !== true) {
    return { itemBlocked: off !== null && !allowedBesideOneHand(main?.base ?? null, off.base), blocked: false, ghost: null };
  }

  const blocked = !leavesOffHand(main.base, rules);

  return { itemBlocked: off !== null && !allowedBeside(main.base, off.base, off.item, rules), blocked, ghost: empty && blocked ? main : null };
}

/** A slot as the rules see it: whether the game would show it, whether the app wants it shown, and what is worn in it. */
interface JudgedSlot {
  state: WornSlot;
  /** The game would show it for this character. */
  inGame: boolean;
  shown: boolean;
}

/** Every slot the character may have or the app asked for, judged; a third set's or a third ring's of neither is left out. */
function judge(data: PaperdollCoreData, equipment: Equipment, options: WornOptions): JudgedSlot[] {
  const rules = [...new Set([...(options.offHandRules ?? []), ...equipmentOffHandRules(data, equipment)])];
  const charms = data.layout.slots.filter((slot) => slot.locked !== undefined);
  const asked = (slot: DollSlot) => options.slots?.includes(slot.id) === true;
  // A charm slot is counted below, and a limb needs nothing.
  const owns = (slot: DollSlot) =>
    !slot.unlockable || slot.locked !== undefined || slot.wornOnly === true || (slot.weaponSet !== undefined ? options.weaponSets === 3 : options.thirdRing === true);

  const beside = data.layout.slots.flatMap((slot) => {
    const { id, weaponSet } = slot;
    const owned = owns(slot);

    if (!owned && !asked(slot)) {
      return [];
    }

    const item = equipment[id];
    const resolved = item !== undefined ? resolve(data, item) : null;
    const { itemBlocked, blocked, ghost } =
      slot.inventoryType === 'Offhand' && weaponSet !== undefined
        ? besideMainHand(mainHand(data, equipment, weaponSet, rules), resolved, item === undefined, rules)
        : { itemBlocked: false, blocked: false, ghost: null };

    return [{ slot, owned, item, resolved, itemBlocked, blocked, ghost }];
  });
  const opened = openedCharmSlots(
    data,
    beside.flatMap(({ slot, owned, resolved, itemBlocked }) =>
      resolved !== null && problemOf(slot, resolved, itemBlocked, !owned, rules) === null ? [{ slot, item: resolved }] : [],
    ),
    options.charmSlots ?? 0,
  );
  // The panel shows all the charm slots of its large frame once one of them is opened that the small one lacks.
  const largeFrame = opened > charms.filter((slot) => !slot.unlockable).length;

  return beside.map(({ slot, owned, item, resolved, itemBlocked, blocked, ghost }) => {
    const { id, weaponSet } = slot;
    const locked = slot.locked !== undefined ? charms.indexOf(slot) >= opened : !owned;
    const problem = item === undefined ? null : problemOf(slot, resolved, itemBlocked, locked, rules);
    const inGame = owned && (slot.wornOnly === true ? item !== undefined && problem === null : slot.locked === undefined || !slot.unlockable || largeFrame);

    return {
      state: { id, ...(weaponSet !== undefined ? { weaponSet } : {}), worn: problem === null ? resolved : null, problem, locked, ghost, blocked },
      inGame,
      shown: options.slots === undefined ? inGame : asked(slot),
    };
  });
}

/**
 * The slots the game would show for a character, by id, in the panel's order, those of all its weapon sets: the charm
 * slots of its large frame once a fourth is opened (when the game changes to it was not seen), a limb's slot while a
 * limb is in it, a third set's and a third ring's by `options`. `options.slots` changes nothing here: an app adds its
 * own to these and gives them back as that.
 */
export function shownSlots(data: PaperdollCoreData, equipment: Equipment, options: WornOptions = {}): string[] {
  return judge(data, equipment, options).flatMap(({ state, inGame }) => (inGame ? [state.id] : []));
}

/**
 * The items a character wears, each in its slot: worn when the slot takes it ({@link slotTakes}), the main hand allows it
 * beside itself and, for a charm slot, the belt ({@link charmSlots}) or a "+1 Charm Slot" of an item or a passive opens
 * it; else the slot says why (`problem`).
 * `options` says which slots only some characters have, and which passives let an off hand beside a two-handed weapon; the
 * items that do ({@link equipmentOffHandRules}) are read off the equipment. The slots are those the game would show
 * ({@link shownSlots}), or those of `options.slots`.
 */
export function wornEquipment(data: PaperdollCoreData, equipment: Equipment, options: WornOptions = {}): WornEquipment {
  const judged = judge(data, equipment, options);
  const unshown = Object.entries(equipment).flatMap(([slot, item]): UnshownItem[] => {
    const known = judged.find(({ state }) => state.id === slot);

    if (item === undefined || known?.shown === true) {
      return [];
    }

    return [{ slot, item, reason: slotOf(data, slot) === undefined ? 'no-slot' : known?.inGame === true ? 'not-shown' : 'not-unlocked' }];
  });

  return { slots: judged.flatMap(({ state, shown }) => (shown ? [state] : [])), unshown };
}

function problemOf(slot: DollSlot, item: WornItem | null, blocked: boolean, locked: boolean, rules: readonly OffHandRule[]): SlotProblem | null {
  if (item === null) {
    return 'unknown';
  }

  if (!fits(slot, item.base, rules)) {
    return 'slot';
  }

  if (blocked) {
    return 'blocked';
  }

  return locked ? 'locked' : null;
}
