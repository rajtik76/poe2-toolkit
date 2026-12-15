/** The frames the game draws an item's tooltip in (`ItemFrameType`): header art, separator and colour. */

import type { GgpkImageSource, GgpkSource } from '@poe2-toolkit/ggpk';
import type { HeaderArt, ItemFrame } from '@poe2-toolkit/tooltip-core';

import { toHex } from './colours.js';

interface ItemFrameTypeRow {
  Id?: string;
  DoubleLine?: boolean;
  HeaderSingle?: string;
  HeaderDouble?: string;
  Color?: number[];
  Separator?: string;
}

const IN_GAME = 'Art/2DArt/UIImages/InGame';

/** A header column names the art's stem (`ItemsHeaderCurrency`); its three sprites add `Left`, `Middle` and `Right`. */
function headerArt(stem: string): HeaderArt {
  return { left: `${IN_GAME}/${stem}Left`, middle: `${IN_GAME}/${stem}Middle`, right: `${IN_GAME}/${stem}Right` };
}

export type FrameSource = GgpkSource & Pick<GgpkImageSource, 'resolveSprite'>;

/** Every sprite a frame is drawn with. */
function frameSprites(frame: ItemFrame): string[] {
  return [frame.header, frame.headerDouble].flatMap((header) => [header.left, header.middle, header.right]).concat(frame.separator);
}

/**
 * Keyed by `Id`. A row without an id, header art, separator or colour is left out, and so is a frame whose art the
 * patch's UI image index lacks: two rows of 1.0.0.3.3 (`DivinationCard`, `RunicSupporterFoil`) are PoE1's and name
 * headers PoE2 does not ship.
 */
export async function buildFrames(source: FrameSource): Promise<Record<string, ItemFrame>> {
  const rows = (await source.table('ItemFrameType')) as ItemFrameTypeRow[];
  const frames: Record<string, ItemFrame> = {};

  for (const row of rows) {
    if (!row.Id || !row.HeaderSingle || !row.Separator || !row.Color) {
      continue;
    }

    const frame: ItemFrame = {
      header: headerArt(row.HeaderSingle),
      headerDouble: headerArt(row.HeaderDouble || row.HeaderSingle),
      doubleLine: row.DoubleLine === true,
      separator: row.Separator,
      colour: toHex(row.Color),
    };
    const found = await Promise.all(frameSprites(frame).map((sprite) => source.resolveSprite(sprite)));

    if (found.every((ref) => ref !== null)) {
      frames[row.Id] = frame;
    }
  }

  return frames;
}
