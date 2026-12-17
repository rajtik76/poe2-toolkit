/** Decodes the rune icons referenced by {@link RuneData} to PNGs keyed by their DDS path with a `.png` extension. A soul core's icon is its base's visual identity. */

import { decodeDdsIcons, decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, SpriteSource } from '@poe2-toolkit/ggpk';

import type { RuneData } from './buildRunes.js';

export type RuneIconsResult = DdsIconsResult;

/** The source is responsible for path casing; keys keep the original case. */
export async function buildRuneIcons(source: DdsSource, data: RuneData): Promise<RuneIconsResult> {
  const ddsPaths: string[] = [];

  for (const rune of Object.values(data)) {
    if (rune.icon && rune.icon.toLowerCase().endsWith('.dds')) {
      ddsPaths.push(rune.icon);
    }
  }

  return decodeDdsIcons(source, ddsPaths);
}

/**
 * Decodes the art drawn in a socket holding each augment ({@link RuneData}'s `socketArtShown`, which takes in every
 * `socketArt`, a UIImages sprite name) to PNGs keyed by the name plus `.png`.
 */
export async function buildSocketArtIcons(source: SpriteSource, data: RuneData): Promise<RuneIconsResult> {
  return decodeSpriteIcons(source, Object.values(data).flatMap((rune) => (rune.socketArtShown ? [rune.socketArtShown] : [])));
}
