/** The art the tooltips are drawn with, by UI sprite name, and its decode to PNG. */

import { decodeDdsIcons, decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, SpriteSource } from '@poe2-toolkit/ggpk';
import type { AnointmentItem, HeaderArt, TooltipArt } from '@poe2-toolkit/tooltip-core';

const IN_GAME = 'Art/2DArt/UIImages/InGame';
const COMMON = 'Art/2DArt/UIImages/Common';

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
  },
  pin: {
    pin: `${COMMON}/FourButtonPinFlat`,
    close: `${COMMON}/FourButtonCloseFlat`,
    background: `${COMMON}/FourButtonPinFlatBg`,
  },
};

export type TooltipIconsResult = DdsIconsResult;

/**
 * Every sprite of `art` and every anointment item's icon as a PNG, keyed by `iconFile` of its name or path. An image the
 * patch lacks is skipped and counted.
 */
export async function buildTooltipIcons(
  source: SpriteSource & DdsSource,
  anointments: Record<string, AnointmentItem>,
  art: TooltipArt = TOOLTIP_ART,
): Promise<TooltipIconsResult> {
  const names = [
    ...Object.values(art.passive.headers).flatMap((header) => [header.left, header.middle, header.right]),
    art.pin.pin,
    art.pin.close,
    art.pin.background,
  ];
  const [sprites, items] = await Promise.all([
    decodeSpriteIcons(source, names),
    decodeDdsIcons(source, Object.values(anointments).map((item) => item.icon)),
  ]);

  return {
    icons: { ...sprites.icons, ...items.icons },
    report: { packed: sprites.report.packed + items.report.packed, missing: sprites.report.missing + items.report.missing },
  };
}
