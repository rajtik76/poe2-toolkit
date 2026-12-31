import type { CoreBase } from '@poe2-toolkit/item-core';
import type { Rune, RuneData } from '@poe2-toolkit/rune-extractor';

/** An augment of the list: the game's id (its key in runes.json), its name and its entry. */
export interface AugmentEntry {
  id: string;
  name: string;
  augment: Rune;
}

/** Every augment, by name. */
export function augmentEntries(runes: RuneData): AugmentEntry[] {
  return Object.entries(runes)
    .map(([id, augment]) => ({ id, name: augment.name, augment }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The kinds the augments have (rune-extractor's `type`: "Rune", "Soul Core", "Idol"), by name: the kind chips. */
export function augmentKinds(entries: readonly AugmentEntry[]): string[] {
  return [...new Set(entries.flatMap(({ augment }) => (augment.type === null ? [] : [augment.type])))].sort((a, b) => a.localeCompare(b));
}

/** The slots the augments' effects name (the keys of `slotClasses`: "Martial Weapon", "Helmets"), by name: the slot select. */
export function augmentSlotNames(entries: readonly AugmentEntry[]): string[] {
  return [...new Set(entries.flatMap(({ augment }) => Object.keys(augment.slotClasses)))].sort((a, b) => a.localeCompare(b));
}

/** What the list keeps. */
export interface AugmentFilter {
  query: string;
  /** Picked kinds; none keeps every kind. */
  kinds: ReadonlySet<string>;
  /** Picked slots; none keeps every augment, else one whose effects name a picked slot. */
  slots: ReadonlySet<string>;
}

/** The augments the filter keeps: the search in the name or an effect (case-insensitive), a picked kind and slot. */
export function findAugments(entries: readonly AugmentEntry[], { query, kinds, slots }: AugmentFilter): AugmentEntry[] {
  const needle = query.trim().toLowerCase();

  return entries.filter(
    ({ name, augment }) =>
      (kinds.size === 0 || (augment.type !== null && kinds.has(augment.type))) &&
      (slots.size === 0 || Object.keys(augment.slotClasses).some((slot) => slots.has(slot))) &&
      (needle === '' || name.toLowerCase().includes(needle) || augment.effects.some((effect) => effect.toLowerCase().includes(needle))),
  );
}

/** A kind of base that takes augments: its class as the sheet names it, and the base standing for it. */
export interface BaseKind {
  /** The base's `itemClass`, with the class jewellery takes augments as: "Ring (as Gloves)". */
  label: string;
  /** The base's name, a key of items.json. */
  name: string;
  base: CoreBase;
}

/**
 * One base of each class that has sockets by some route (item-extractor's `socketCap`, else `maxSockets`), the first by
 * name, and of jewellery socketable as other gear one per class it takes augments as: the rows item-core's
 * `augmentSlots` is asked for. A presentation choice only: every base of a class gives the same slots.
 */
export function baseKinds(items: Readonly<Record<string, CoreBase>>): BaseKind[] {
  const kinds = new Map<string, BaseKind>();

  for (const name of Object.keys(items).sort((a, b) => a.localeCompare(b))) {
    const base = items[name]!;
    const sockets = base.socketCap ?? base.maxSockets ?? 0;

    if (base.itemClass === null || sockets === 0) {
      continue;
    }

    const label = base.socketsAs ? `${base.itemClass} (as ${base.socketsAs})` : base.itemClass;

    if (!kinds.has(label)) {
      kinds.set(label, { label, name, base });
    }
  }

  return [...kinds.values()].sort((a, b) => a.label.localeCompare(b.label));
}
