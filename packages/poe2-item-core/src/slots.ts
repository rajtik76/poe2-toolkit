/** Which of an augment's slots apply to a base: what its effects do on that item, and the tags they give it. */

import { itemBase } from './bases.js';
import { own } from './own.js';
import type { CoreAugment, CoreBase, ItemInstance } from './types.js';

/** The item class flag of armour: the gear jewellery socketable as other gear takes augments as. */
const ARMOUR = 'ARMOUR';

/**
 * The slots of an augment that apply to a base, in the augment's order: those whose item classes take the base's class
 * (rune-extractor's `slotClasses`), those whose flag the class has (`slotFlags`: "Martial Weapon" a `WEAPON`, "Armour"
 * an `ARMOUR`), and one that names neither ("All Equipment"), which applies to any.
 */
export function augmentSlots(base: CoreBase, augment: CoreAugment): string[] {
  // Jewellery socketable as other gear takes augments as that gear, which is armour.
  const as = base.socketsAs ?? null;
  const itemClass = as ?? base.itemClass;
  const classFlags = as !== null ? [ARMOUR] : (base.classFlags ?? []);

  return Object.keys(augment.slotClasses).filter((slot) => {
    // A key of the record.
    const classes = augment.slotClasses[slot]!;
    const flag = augment.slotFlags[slot] ?? null;

    if (classes.length === 0 && flag === null) {
      return true;
    }

    return (itemClass !== null && classes.includes(itemClass)) || (flag !== null && classFlags.includes(flag));
  });
}

/**
 * The tags augments give an item of the base: those of their slots that apply to it (rune-extractor's `itemTags`, a
 * warping rune's `soul` on a body armour), each once. A name the data lacks gives none.
 */
export function augmentTags(augments: Readonly<Record<string, CoreAugment>>, base: CoreBase, names: readonly (string | null)[]): string[] {
  const tags = names.flatMap((name) => {
    const augment = name === null ? undefined : own(augments, name);

    if (augment?.itemTags === undefined) {
      return [];
    }

    const slots = augmentSlots(base, augment);

    return augment.itemTags.flatMap(({ slot, tags: given }) => (slots.includes(slot) ? given : []));
  });

  return [...new Set(tags)];
}

/**
 * The tags an item carries, which a mod's spawn weights read (mod-extractor's `canRoll`, `goesOn`): its base's
 * (item-extractor's `tags`, of the row it names) and those the augments in its sockets give it ({@link augmentTags}:
 * Medved's Tending gives a body armour `soul`, and the Soul mods roll on it). Empty for a base the data does not have.
 */
export function itemTags(data: { items: Readonly<Record<string, CoreBase>>; augments: Readonly<Record<string, CoreAugment>> }, item: ItemInstance): string[] {
  const base = itemBase(data, item);

  return base === undefined ? [] : carriedTags(data.augments, base, item.sockets);
}

/** The base's tags and those the augments named give an item of it, each once: {@link itemTags} of a base and names. */
export function carriedTags(augments: Readonly<Record<string, CoreAugment>>, base: CoreBase, names: readonly (string | null)[]): string[] {
  return [...new Set([...(base.tags ?? []), ...augmentTags(augments, base, names)])];
}
