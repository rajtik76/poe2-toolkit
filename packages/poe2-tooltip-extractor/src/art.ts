/** The art the tooltips are drawn with, by UI sprite name, and its decode to PNG. */

import { decodeDdsIcons, decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, SpriteSource } from '@poe2-toolkit/ggpk';
import type { AnointmentItem, HeaderArt, ItemFrame, TooltipArt } from '@poe2-toolkit/tooltip-core';

const IN_GAME = 'Art/2DArt/UIImages/InGame';
const SMART_HOVER = `${IN_GAME}/SmartHover`;
const COMMON = 'Art/2DArt/UIImages/Common';

/** A gem tooltip's tab, open or closed: `GemHoverTab{Active,Inactive}{Left,Center,Right}`. */
function gemTab(state: 'Active' | 'Inactive'): HeaderArt {
  return {
    left: `${SMART_HOVER}/GemHoverTab${state}Left`,
    middle: `${SMART_HOVER}/GemHoverTab${state}Center`,
    right: `${SMART_HOVER}/GemHoverTab${state}Right`,
  };
}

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
  // The set Path of Building's gem tooltip draws, as gem-extractor's GEM_TOOLTIP_ART names it.
  gem: {
    title: `${SMART_HOVER}/GemHoverTitle`,
    titleLineage: `${SMART_HOVER}/GemHoverTitleUnique`,
    background: `${SMART_HOVER}/GemHoverImage/GemHoverImageEmpty`,
    statLine: `${SMART_HOVER}/GemHoverModBg`,
    separator: `${IN_GAME}/ItemsSeparatorGem`,
    iconFrame: `${IN_GAME}/SkillPanel/SkillPanelSkillIconFrame`,
    tabActive: gemTab('Active'),
    tabInactive: gemTab('Inactive'),
    // The full-width line, fading at both ends, the game draws a row of tabs on.
    tabDivider: `${SMART_HOVER}/GemHoverDividerGreenBig`,
  },
  pin: {
    pin: `${COMMON}/FourButtonPinFlat`,
    close: `${COMMON}/FourButtonCloseFlat`,
    background: `${COMMON}/FourButtonPinFlatBg`,
  },
};

export type TooltipIconsResult = DdsIconsResult;

/** A sprite's name, or a three-part header's three. */
function spriteNames(sprite: string | HeaderArt): string[] {
  return typeof sprite === 'string' ? [sprite] : [sprite.left, sprite.middle, sprite.right];
}

/**
 * Every sprite of `art` and of the item `frames`, every inline image (`images`) and every anointment item's icon as a PNG,
 * keyed by `iconFile` of its name or path: a UI sprite through the sprite index, a DDS path (an item's icon, some inline images) decoded as it
 * is. An image the patch lacks is skipped and counted.
 */
export async function buildTooltipIcons(
  source: SpriteSource & DdsSource,
  anointments: Record<string, AnointmentItem>,
  art: TooltipArt = TOOLTIP_ART,
  images: Record<string, string> = {},
  frames: Record<string, ItemFrame> = {},
): Promise<TooltipIconsResult> {
  const inline = [...new Set(Object.values(images))];
  const isDds = (reference: string): boolean => reference.toLowerCase().endsWith('.dds');
  const names = [
    ...inline.filter((reference) => !isDds(reference)),
    ...Object.values(art.passive.headers).flatMap(spriteNames),
    ...Object.values(art.gem).flatMap(spriteNames),
    art.pin.pin,
    art.pin.close,
    art.pin.background,
    ...Object.values(frames).flatMap((frame) => [frame.header, frame.headerDouble, frame.separator].flatMap(spriteNames)),
  ];
  const [sprites, items] = await Promise.all([
    decodeSpriteIcons(source, names),
    decodeDdsIcons(source, [...Object.values(anointments).map((item) => item.icon), ...inline.filter(isDds)]),
  ]);

  return {
    icons: { ...sprites.icons, ...items.icons },
    report: { packed: sprites.report.packed + items.report.packed, missing: sprites.report.missing + items.report.missing },
  };
}
