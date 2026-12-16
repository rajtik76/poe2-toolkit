/** The game's UI texts the tooltips read (`ClientStrings`): a gem's row labels and value templates. */

import type { GgpkSource } from '@poe2-toolkit/ggpk';
import { TOOLTIP_STRINGS } from '@poe2-toolkit/tooltip-core';

interface ClientStringRow { Id?: string; Text?: string }

/**
 * Keyed by `Id`, only the rows `TOOLTIP_STRINGS` names, from `ClientStrings` and `ClientStrings2` (a granted skill's
 * "Level {1} {0} (Max Level {2})" is there); an id in both keeps the first table's. Line breaks come out as `\n`.
 */
export async function buildStrings(source: GgpkSource): Promise<Record<string, string>> {
  const wanted = new Set<string>(Object.values(TOOLTIP_STRINGS));
  const rows = [
    ...((await source.table('ClientStrings')) as ClientStringRow[]),
    ...((await source.table('ClientStrings2')) as ClientStringRow[]),
  ];
  const strings: Record<string, string> = {};

  for (const row of rows) {
    if (row.Id && wanted.has(row.Id) && row.Text !== undefined && !Object.hasOwn(strings, row.Id)) {
      strings[row.Id] = row.Text.replace(/\r/g, '');
    }
  }

  return strings;
}
