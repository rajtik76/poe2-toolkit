/**
 * The items a character wears, by the game's rules: which slot takes which item, what goes beside a two-handed weapon,
 * how many charm slots the belt opens. No geometry: where a slot is drawn is `@poe2-toolkit/paperdoll-scene`'s.
 */

import { uniqueDefinition, uniqueVariant } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';

import type { DollItem, DollSlot, Equipment, OffHandRule, PaperdollCoreData, SlotProblem, UnshownItem, WornEquipment, WornItem, WornOptions, WornSlot } from './types.js';

/** The stat of a belt's "Has N Charm Slots". */
const CHARM_SLOTS_STAT = 'local_charm_slots';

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

/**
 * A one-hand weapon class no off hand takes, beside any main hand: Path of Building's rule (`IsItemValidForSlot`), which
 * the game's data does not hold. The class has the `ONE_HAND` flag as the others do.
 */
const NO_OFF_HAND_CLASSES: readonly string[] = ['Spear'];

/** The two-handed classes Giant's Blood wields in one hand. */
const GIANTS_BLOOD_CLASSES: readonly string[] = ['Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace'];

const has = (rules: readonly OffHandRule[], rule: OffHandRule): boolean => rules.includes(rule);
const classOf = (base: DollItem): string => base.itemClass ?? '';

/**
 * Whether a slot takes a base: its `inventoryType` (and item class, for a flask or a charm), a one-hand weapon in the off
 * hand, and with Giant's Blood a two-handed sword, axe or mace there too.
 */
function fits(slot: DollSlot, base: DollItem, rules: readonly OffHandRule[]): boolean {
  if (slot.inventoryType === 'Offhand' && base.classFlags?.includes('ONE_HAND') === true && !NO_OFF_HAND_CLASSES.includes(classOf(base))) {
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
 * `ONE_HAND` flag) in an off hand slot too, but a spear; with Giant's Blood among `rules`, a two-handed sword, axe or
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

/** The main hands beside which no one-hand weapon but a sceptre goes in the off hand (Path of Building's `IsItemValidForSlot`). */
const NO_WEAPON_BESIDE: readonly string[] = ['Wand', 'Sceptre'];

const SCEPTRE = 'Sceptre';

/**
 * Whether an off hand may hold `off` beside a one-hand main hand or none, as Path of Building's `IsItemValidForSlot`
 * allows it: no quiver (a bow's only), and no one-hand weapon beside a wand or a sceptre. A sceptre is no such weapon: the
 * game lets it in the off hand beside any of them but another sceptre ("Sceptres can be equipped in your main hand or off
 * hand, but you cannot Dual Wield two Sceptres"; Path of Building allows two).
 */
function allowedBesideOneHand(main: DollItem | null, off: DollItem): boolean {
  if (classOf(off) === 'Quiver') {
    return false;
  }

  if (classOf(off) === SCEPTRE) {
    return main === null || classOf(main) !== SCEPTRE;
  }

  return !(off.inventoryType === 'Weapon' && main !== null && NO_WEAPON_BESIDE.includes(classOf(main)));
}

/** Whether an off hand may hold `off` beside a two-handed main hand, as Path of Building's `CalcSetup` allows it. */
function allowedBeside(main: DollItem, off: DollItem, offItem: ItemInstance, rules: readonly OffHandRule[]): boolean {
  const [kind, other] = [classOf(main), classOf(off)];

  return (
    (kind === 'Bow' && other === 'Quiver') ||
    (has(rules, 'giantsBlood') && GIANTS_BLOOD_CLASSES.includes(kind) && other !== 'Quiver') ||
    (has(rules, 'lordOfTheWilds') && kind === 'Talisman' && other === 'Sceptre' && offItem.rarity !== 'unique') ||
    (has(rules, 'instrumentsOfPower') && kind === 'Staff' && other === 'Focus') ||
    (has(rules, 'arcaneArchery') && kind === 'Bow' && other === 'Wand')
  );
}

/** The value of each roll of a mod the item has, as rolled where given, else at the top of its range. */
function charmSlotsOf(data: PaperdollCoreData, id: string, values: readonly number[] | undefined): number {
  const rolls = own(data.mods, id)?.rolls ?? [];

  return rolls.reduce((sum, roll, index) => (roll.stat === CHARM_SLOTS_STAT ? sum + (values?.[index] ?? roll.max) : sum), 0);
}

/**
 * How many charm slots a belt opens: the `local_charm_slots` of its base's implicits ("Has (1-3) Charm Slots") and of its
 * explicits and enchantments, as rolled in the item's `implicits`, `explicits` and `enchants`. An implicit without a value given counts at the top
 * of its range. `0` without a belt or for one the data does not have.
 */
export function charmSlots(data: PaperdollCoreData, belt: ItemInstance | undefined): number {
  const resolved = belt !== undefined ? resolve(data, belt) : null;

  if (belt === undefined || resolved === null) {
    return 0;
  }

  const implicits = resolved.base.implicits.reduce(
    (sum, id) => sum + charmSlotsOf(data, id, belt.implicits?.find((mod) => mod.id === id)?.values),
    0,
  );

  return [...(belt.explicits ?? []), ...(belt.enchants ?? [])].reduce((sum, mod) => sum + charmSlotsOf(data, mod.id, mod.values), implicits);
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

/**
 * The items a character wears, each in its slot: worn when the slot takes it ({@link slotTakes}), the main hand allows it
 * beside itself and, for a charm slot, the belt opens it ({@link charmSlots}); else the slot says why (`problem`).
 * `options` says which slots only some characters have, and which passives let an off hand beside a two-handed weapon; the
 * items that do ({@link equipmentOffHandRules}) are read off the equipment.
 */
export function wornEquipment(data: PaperdollCoreData, equipment: Equipment, options: WornOptions = {}): WornEquipment {
  const rules = [...new Set([...(options.offHandRules ?? []), ...equipmentOffHandRules(data, equipment)])];
  const owns = (slot: DollSlot) => !slot.unlockable || (slot.weaponSet !== undefined ? options.weaponSets === 3 : options.thirdRing === true);
  const belt = equipment['Belt1'];
  const opened = belt !== undefined && slotTakes(data, 'Belt1', belt, rules) ? charmSlots(data, belt) : 0;
  const charms = data.layout.slots.filter((slot) => slot.locked !== undefined).map((slot) => slot.id);

  const slots = data.layout.slots.filter(owns).map((slot): WornSlot => {
    const { id, weaponSet } = slot;
    const item = equipment[id];
    const resolved = item !== undefined ? resolve(data, item) : null;
    const locked = slot.locked !== undefined && charms.indexOf(id) >= opened;
    const { itemBlocked, blocked, ghost } =
      slot.inventoryType === 'Offhand' && weaponSet !== undefined
        ? besideMainHand(mainHand(data, equipment, weaponSet, rules), resolved, item === undefined, rules)
        : { itemBlocked: false, blocked: false, ghost: null };
    const problem = item === undefined ? null : problemOf(slot, resolved, itemBlocked, locked, rules);

    return { id, ...(weaponSet !== undefined ? { weaponSet } : {}), worn: problem === null ? resolved : null, problem, locked, ghost, blocked };
  });

  const unshown = Object.entries(equipment).flatMap(([slot, item]): UnshownItem[] => {
    const known = slotOf(data, slot);

    return item === undefined || (known !== undefined && owns(known)) ? [] : [{ slot, item, reason: known === undefined ? 'no-slot' : 'not-unlocked' }];
  });

  return { slots, unshown };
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
