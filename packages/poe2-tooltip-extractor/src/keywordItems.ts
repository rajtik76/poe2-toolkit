/** The items a word of the game's texts can name (`KeywordPopups.ItemReference`), with the icon the game draws before it. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import type { KeywordItem } from '@poe2-toolkit/tooltip-core';

interface KeywordPopupRow { Id?: string; ItemReference?: number | null }
interface ItemReferenceRow { BaseItemType?: number | null; UniqueName?: number | null; ItemVisualIdentity?: number | null }
interface BaseItemTypeRow { Id?: string; ItemVisualIdentity?: number | null }
interface ItemVisualIdentityRow { DDSFile?: string }
interface WordsRow { Text?: string }

/**
 * Keyed by `KeywordPopups.Id`, the key a link names. The item is a unique's `Words.Text` or a base's `BaseItemTypes.Id`, as
 * item-extractor keys it; the icon its own (`ItemVisualIdentity`), else the base's. One without an item or an icon is left out.
 */
export async function buildKeywordItems(source: GgpkSource): Promise<Record<string, KeywordItem>> {
  const popups = (await source.table('KeywordPopups')) as KeywordPopupRow[];
  const references = (await source.table('KeywordPopupItemReference')) as ItemReferenceRow[];
  const bases = (await source.table('BaseItemTypes')) as BaseItemTypeRow[];
  const visuals = (await source.table('ItemVisualIdentity')) as ItemVisualIdentityRow[];
  const words = (await source.table('Words')) as WordsRow[];
  const at = <T>(rows: readonly T[], index: number | null | undefined): T | undefined => (index == null ? undefined : rows[index]);
  const items: Record<string, KeywordItem> = {};

  for (const popup of popups) {
    const reference = at(references, popup.ItemReference);
    const base = at(bases, reference?.BaseItemType);
    const item = at(words, reference?.UniqueName)?.Text ?? base?.Id;
    const icon = (at(visuals, reference?.ItemVisualIdentity) ?? at(visuals, base?.ItemVisualIdentity))?.DDSFile;

    if (popup.Id && item && icon) {
      items[popup.Id] = { item, icon };
    }
  }

  return items;
}
