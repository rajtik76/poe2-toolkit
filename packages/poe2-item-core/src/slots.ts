/** Which of an augment's slots apply to a base: what its effects do on that item. */

import type { CoreAugment, CoreBase } from './types.js';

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
