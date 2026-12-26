/** The kinds of quality a Catalyst puts on a ring, an amulet or a jewel: the mods each raises (`AlternateQualityTypes`). */

import type { GgpkSource } from '@poe2-toolkit/ggpk';

/** One kind of quality. Each percent of it raises the values of the mods it names by one percent. */
export interface QualityType {
  /** As the item's tooltip names it: "Quality (Mana Modifiers)". */
  name: string;
  /** The item that gives it, by its name: "Neural Catalyst". */
  catalyst: string;
  /** The item classes that take it, by `ItemClasses.Id`: rings and amulets, or jewels. */
  itemClasses: string[];
  /** It raises a mod with any of these tags, mod-extractor's `tagIds`. */
  tags: string[];
  /** Whether it raises an item's implicits. */
  implicits: boolean;
  /** Whether it raises an item's explicits. */
  explicits: boolean;
}

/** The kinds of quality by `AlternateQualityTypes.Id`: `JewelleryQualityMana`, a jewel's `CurrencyJewelQualityMana`. */
export type QualityTypes = Record<string, QualityType>;

interface AlternateQualityTypeRow { Id: string; Description: string; Item: number; ItemClass: number[]; ModEffectStat: number }
interface ModEffectStatRow { Tags: number[]; ApplyToImplicit: boolean; ApplyToExplicit: boolean }
interface NamedRow { Name: string }
interface IdRow { Id: string }

export async function buildQualityTypes(source: GgpkSource): Promise<QualityTypes> {
  const AlternateQualityTypes = (await source.table('AlternateQualityTypes')) as unknown as AlternateQualityTypeRow[];
  const ModEffectStats = (await source.table('ModEffectStats')) as unknown as ModEffectStatRow[];
  const BaseItemTypes = (await source.table('BaseItemTypes')) as unknown as NamedRow[];
  const ItemClasses = (await source.table('ItemClasses')) as unknown as IdRow[];
  const Tags = (await source.table('Tags')) as unknown as IdRow[];

  return Object.fromEntries(
    AlternateQualityTypes.map((row): [string, QualityType] => {
      // Every key of a row points at a row of its table.
      const effect = ModEffectStats[row.ModEffectStat]!;

      return [
        row.Id,
        {
          name: row.Description,
          catalyst: BaseItemTypes[row.Item]!.Name,
          itemClasses: row.ItemClass.map((index) => ItemClasses[index]!.Id),
          tags: effect.Tags.map((index) => Tags[index]!.Id),
          implicits: effect.ApplyToImplicit,
          explicits: effect.ApplyToExplicit,
        },
      ];
    }),
  );
}
