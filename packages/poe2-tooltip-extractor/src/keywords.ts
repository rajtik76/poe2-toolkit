/** The game's keyword popups (`KeywordPopups`): what an underlined word in a tooltip opens. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import type { Keyword } from '@poe2-toolkit/tooltip-core';

interface KeywordPopupRow { Id?: string; Term?: string; Definition?: string }

/** GGG's mark for content not in the game: "[DNT-UNUSED] Edict Declaration". */
const UNRELEASED = /\[DNT/;

/**
 * Keyed by `Id`, the key a link names. Only popups with a title of their own: a row without one shows an item or a
 * modifier (`ItemReference`, `ModReference`), which the item tooltips will draw. A popup GGG marks as unreleased is left
 * out. Line breaks come out as `\n`.
 */
export async function buildKeywords(source: GgpkSource): Promise<Record<string, Keyword>> {
  const rows = (await source.table('KeywordPopups')) as KeywordPopupRow[];
  const keywords: Record<string, Keyword> = {};

  for (const row of rows) {
    if (row.Id && row.Term && !UNRELEASED.test(row.Term)) {
      keywords[row.Id] = { term: row.Term, definition: (row.Definition ?? '').replace(/\r/g, '') };
    }
  }

  return keywords;
}
