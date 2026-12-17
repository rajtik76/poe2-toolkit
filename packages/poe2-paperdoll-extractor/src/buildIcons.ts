/** Decodes the paper doll's art to PNGs, each under its DDS path with `.png`, as every extractor keys its images. */

import { decodeDdsIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource } from '@poe2-toolkit/ggpk';

import { paperdollArt } from './buildPaperdoll.js';
import type { PaperdollData } from './buildPaperdoll.js';

export type PaperdollIconsResult = DdsIconsResult;

/** The panel's art, the flask and charm frames, the weapon set tabs and the small slots, 1x and 4K. */
export function buildPaperdollIcons(source: DdsSource, data: PaperdollData): Promise<PaperdollIconsResult> {
  return decodeDdsIcons(source, paperdollArt(data));
}
