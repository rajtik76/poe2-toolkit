import type { SceneSlot } from '@poe2-toolkit/paperdoll-scene';

/** What a slot holds as the sheet reads it: its item's name, or that it is locked or empty. */
export function holds(slot: SceneSlot): string {
  return slot.item?.name ?? (slot.closed ? 'locked' : 'empty');
}
