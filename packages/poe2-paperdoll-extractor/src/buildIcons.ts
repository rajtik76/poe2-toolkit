/**
 * Decodes the paper doll's art to PNGs as every extractor keys its images: a DDS under its path with `.png`, the socket
 * ring's sprite under its name plus `.png`.
 */

import { decodeDdsIcons, decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, SpriteSource } from '@poe2-toolkit/ggpk';

import { paperdollArt } from './buildPaperdoll.js';
import type { PaperdollData } from './buildPaperdoll.js';

export type PaperdollIconsResult = DdsIconsResult;

/** The panel's art, the flask and charm frames, the weapon set tabs and the small slots, 1x and 4K, and the socket ring. */
export async function buildPaperdollIcons(source: DdsSource & SpriteSource, data: PaperdollData): Promise<PaperdollIconsResult> {
  const [art, ring] = await Promise.all([decodeDdsIcons(source, paperdollArt(data)), decodeSpriteIcons(source, [data.sockets.ring])]);

  return {
    icons: { ...art.icons, ...ring.icons },
    report: { packed: art.report.packed + ring.report.packed, missing: art.report.missing + ring.report.missing },
  };
}
