/** The art the tooltips are drawn with, by UI sprite name, and its decode to PNG. */

import { decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, SpriteSource } from '@poe2-toolkit/ggpk';
import type { HeaderArt, TooltipArt } from '@poe2-toolkit/tooltip-core';

const IN_GAME = 'Art/2DArt/UIImages/InGame';

function passiveHeader(kind: string): HeaderArt {
  return {
    left: `${IN_GAME}/${kind}PassiveHeaderLeft`,
    middle: `${IN_GAME}/${kind}PassiveHeaderMiddle`,
    right: `${IN_GAME}/${kind}PassiveHeaderRight`,
  };
}

/** The game's own names: sprites of the UI image index, each a rectangle of a texture. */
export const TOOLTIP_ART: TooltipArt = {
  passive: {
    headers: {
      normal: passiveHeader('Normal'),
      notable: passiveHeader('Notable'),
      keystone: passiveHeader('Keystone'),
      jewel: passiveHeader('Jewel'),
    },
    separator: `${IN_GAME}/PassiveSkillScreenPassivePopupSeparator`,
  },
};

export type TooltipIconsResult = DdsIconsResult;

/** Every sprite of {@link TOOLTIP_ART} as a PNG, keyed by `iconFile(name)`. A sprite the patch lacks is skipped and counted. */
export async function buildTooltipIcons(source: SpriteSource, art: TooltipArt = TOOLTIP_ART): Promise<TooltipIconsResult> {
  const names = [
    ...Object.values(art.passive.headers).flatMap((header) => [header.left, header.middle, header.right]),
    art.passive.separator,
  ];

  return decodeSpriteIcons(source, names);
}
