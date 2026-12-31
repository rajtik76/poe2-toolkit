import type { ItemData } from '@poe2-toolkit/item-extractor';

/** The id of a base by the name the game shows, as an app finds it: the first a player finds, not one only a unique is on. */
export function baseId(items: ItemData, name: string): string {
  const found = Object.entries(items).find(([, item]) => item.rarity === 'normal' && item.name === name && !item.uniqueOnly);

  if (found === undefined) {
    throw new Error(`no base of the name ${name}`);
  }

  return found[0];
}
