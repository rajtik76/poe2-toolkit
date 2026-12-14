/** The items a notable's anointment takes (`BlightCraftingItems`), with the name and icon of each. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import type { AnointmentItem } from '@poe2-toolkit/tooltip-core';

interface BlightCraftingItemRow { BaseItemType?: number | null; NameShort?: string }
interface BaseItemTypeRow { Name?: string; ItemVisualIdentity?: number | null }
interface ItemVisualIdentityRow { DDSFile?: string }

/**
 * Keyed by `NameShort` ("Ire"), the name a tree node's `recipe` lists. The name and icon are the item's base:
 * `BaseItemTypes.Name`, and `ItemVisualIdentity.DDSFile` through it. A row whose base has no icon is left out.
 */
export async function buildAnointments(source: GgpkSource): Promise<Record<string, AnointmentItem>> {
  const items = (await source.table('BlightCraftingItems')) as BlightCraftingItemRow[];
  const bases = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const visuals = (await source.table('ItemVisualIdentity')) as ItemVisualIdentityRow[];
  const anointments: Record<string, AnointmentItem> = {};

  for (const item of items) {
    const base = item.BaseItemType != null ? bases[item.BaseItemType] : undefined;
    const icon = base?.ItemVisualIdentity != null ? visuals[base.ItemVisualIdentity]?.DDSFile : undefined;

    if (item.NameShort && base?.Name && icon) {
      anointments[item.NameShort] = { name: base.Name, icon };
    }
  }

  return anointments;
}
