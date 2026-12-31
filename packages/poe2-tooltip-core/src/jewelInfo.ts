/** An item as item-core holds it as the jewel tree-core and tree-scene know: what a socket of the passive tree holds. */

import { itemBase } from '@poe2-toolkit/item-core';
import type { ItemInstance } from '@poe2-toolkit/item-core';
import type { JewelInfo } from '@poe2-toolkit/tree-core';

import { itemInstanceInput } from './instanceInput.js';
import type { ItemInstanceData } from './instanceInput.js';
import { itemMods } from './itemMods.js';
import { itemModLines } from './itemTooltip.js';
import { JEWEL, jewelSize } from './jewels.js';
import { resolveItem } from './resolvedItem.js';
import type { TooltipData } from './types.js';

/**
 * The jewel of a socket of the passive tree (`BuildAllocation.jewels`): its name (a unique's, else its base's), its base and the base's name,
 * its rarity, the lines of its enchantments, implicits and explicits as its tooltip shows them, as plain text, and the
 * size of its circle, which its mods give ("Small", "Variable"). tree-core's `jewelRadius` reads the circle off it. The
 * icon is the app's to add: `{ ...jewelInfo(data, tooltips, item), icon }`.
 *
 * `null` for an item that is not a jewel, and for one `itemInstanceInput` gives `null` for: a base or a unique the data
 * does not have.
 *
 * @throws as `itemInstanceInput` and the tooltip do: for a mod the data lacks, a mod with values and no `descriptions`,
 * a keystone a line names (From Nothing) and `passives` does not have.
 */
export function jewelInfo(data: ItemInstanceData, tooltips: TooltipData, item: ItemInstance): JewelInfo | null {
  // Asked first: another item's quality or keystone is no matter here.
  const input = itemBase(data, item)?.itemClass === JEWEL ? itemInstanceInput(data, item) : null;

  if (input === null) {
    return null;
  }

  const resolved = resolveItem(input);
  const { implicits, explicits } = itemMods(resolved);
  const size = jewelSize(resolved, [...implicits, ...explicits], tooltips);

  return {
    name: resolved.title ?? resolved.name,
    rarity: item.rarity.toUpperCase(),
    base: item.base,
    baseName: resolved.name,
    mods: itemModLines(resolved, tooltips).map((line) => line.map((span) => span.text).join('')),
    ...(size !== null && { radius: size.name }),
  };
}
