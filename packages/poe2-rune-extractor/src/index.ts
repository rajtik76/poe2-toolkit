/** Builds rune / soul-core data and icons from a {@link GgpkSource}. Source-agnostic: it downloads nothing itself. Mirrors the item and gem extractors' bundle shape. */

import type { GgpkImageSource, GgpkSource, StatDescriptions } from '@poe2-toolkit/ggpk';

import { buildRuneIcons, buildSocketArtIcons } from './buildIcons.js';
import type { RuneIconsResult } from './buildIcons.js';
import { buildRuneDescriptions, buildRunes } from './buildRunes.js';
import type { RuneData } from './buildRunes.js';
import { buildSocketIcons } from './buildSockets.js';

export { buildRuneDescriptions, buildRunes, DEFAULT_SOCKET_ART } from './buildRunes.js';
export type { RuneData, Rune, RuneLimit, RuneSlotStats, RuneSlotTags } from './buildRunes.js';

export { GGPK_COLUMNS, GGPK_TABLES } from './tables.js';

export { buildRuneIcons, buildSocketArtIcons } from './buildIcons.js';
export type { RuneIconsResult } from './buildIcons.js';

export { buildSocketIcons } from './buildSockets.js';
export type { SocketIconsResult } from './buildSockets.js';

export interface RuneBundle {
  data: RuneData;
  /**
   * Rune inventory icons, the art in a socket holding each (`socketArt`), and the fixed socket UI textures
   * (`ui/<name>.png`); the report counts are the sum of all three.
   */
  icons: RuneIconsResult;
  /** The description blocks of every stat the augments grant, to write them on an item: see {@link buildRuneDescriptions}. */
  descriptions: StatDescriptions;
}

export type RuneSource = GgpkSource & GgpkImageSource;

/** The source is queried for everything; writing the result is the caller's concern. */
export async function extractRunes(source: RuneSource): Promise<RuneBundle> {
  const data = await buildRunes(source);
  const parts = await Promise.all([buildRuneIcons(source, data), buildSocketArtIcons(source, data), buildSocketIcons(source)]);
  const icons: RuneIconsResult = {
    icons: Object.assign({}, ...parts.map((part) => part.icons)) as RuneIconsResult['icons'],
    report: {
      packed: parts.reduce((sum, part) => sum + part.report.packed, 0),
      missing: parts.reduce((sum, part) => sum + part.report.missing, 0),
    },
  };

  return { data, icons, descriptions: await buildRuneDescriptions(source, data) };
}
