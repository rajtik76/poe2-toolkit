/**
 * The Abyssal bones, which desecrate a rare item: the item classes each goes on, the levels it is kept to and the tag it
 * gives the item, from `AbyssBenchTicketTypes`.
 */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

import type { Bone } from '@poe2-toolkit/mod-core';

/** `BaseItemType` indexes `BaseItemTypes`, `UsableOnItemClasses` `ItemClasses`, `Tag` `Tags`; a level of 0 sets none. */
interface BoneRow {
  BaseItemType?: number | null;
  UsableOnItemClasses?: number[];
  MaximumItemLevel?: number;
  MinimumModLevel?: number;
  Tag?: number | null;
}
interface BaseItemTypeRow { Id?: string; Name?: string }
interface IdRow { Id?: string }

/** Every bone, in the table's order. A row whose base item has no id or name is left out. */
export async function buildBones(source: GgpkSource): Promise<Bone[]> {
  const rows = (await source.table('AbyssBenchTicketTypes')) as BoneRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const ItemClasses = (await source.table('ItemClasses')) as IdRow[];
  const Tags = (await source.table('Tags')) as IdRow[];

  return rows.flatMap((row): Bone[] => {
    const base = row.BaseItemType == null ? undefined : BaseItemTypes[row.BaseItemType];

    if (!base?.Id || !base.Name) {
      return [];
    }

    return [
      {
        id: base.Id,
        name: base.Name,
        itemClasses: (row.UsableOnItemClasses ?? []).flatMap((index) => ItemClasses[index]?.Id ?? []),
        maxItemLevel: row.MaximumItemLevel || null,
        minModLevel: row.MinimumModLevel || null,
        tag: row.Tag == null ? null : (Tags[row.Tag]?.Id ?? null),
      },
    ];
  });
}
