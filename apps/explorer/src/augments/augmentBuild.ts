import { augmentSlots } from '@poe2-toolkit/item-core';
import type { Rune } from '@poe2-toolkit/rune-extractor';
import type { TooltipInput } from '@poe2-toolkit/tooltip-core';
import type { BaseKind } from './augmentQuery';

/** Each kind of base the augment applies to, by its label, with the slots of it that apply there (item-core's augmentSlots). */
export function slotsByBase(kinds: readonly BaseKind[], augment: Rune): Record<string, string[]> {
  return Object.fromEntries(kinds.flatMap(({ label, base }) => {
    const slots = augmentSlots(base, augment);

    return slots.length === 0 ? [] : [[label, slots]];
  }));
}

/** What item-core's socketProblem reads of the augment, past its slots: its limit and where it does not go. */
export function socketRules(augment: Rune): Pick<Rune, 'limit' | 'socketBound' | 'canSocketInUniqueItems' | 'canSocketInJewellery' | 'canSocketInCorruptedSanctified'> {
  const { limit, socketBound, canSocketInUniqueItems, canSocketInJewellery, canSocketInCorruptedSanctified } = augment;

  return { limit, socketBound, canSocketInUniqueItems, canSocketInJewellery, canSocketInCorruptedSanctified };
}

/** The augment's tooltip inputs: alone, as in the stash, and socketed, as in an item's socket. */
export function augmentInputs(name: string, augment: Rune): { alone: TooltipInput; socketed: TooltipInput } {
  return { alone: { kind: 'augment', name, augment }, socketed: { kind: 'augment', name, augment, socketed: true } };
}
