/** The art the tooltips are drawn with, by UI sprite name, and its decode to PNG. */

import { decodeDdsIcons, decodeSpriteIcons, encodePng, iconFile, iconsResult, mergeIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, RgbaImage, SpriteSource } from '@poe2-toolkit/ggpk';
import type { AnointmentItem, HeaderArt, ItemArt, ItemFrame, SupportBoxArt, TooltipArt } from '@poe2-toolkit/tooltip-core';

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

/**
 * The texture both of a support's skill boxes are drawn from, side by side: the supported box with its tick on the left,
 * the unsupported one with its cross on the right.
 */
export const SUPPORT_BOXES_SPRITE = `${SMART_HOVER}/SupportableBg`;

/** The art of a support's skill boxes. The two boxes are the halves of {@link SUPPORT_BOXES_SPRITE}, cut by the extractor. */
const SUPPORT_BOX: SupportBoxArt = {
  supportable: `${SUPPORT_BOXES_SPRITE}Supportable`,
  unsupportable: `${SUPPORT_BOXES_SPRITE}Unsupportable`,
  branch: `${SMART_HOVER}/SupportableSubSkillIconMid`,
  lastBranch: `${SMART_HOVER}/SupportableSubSkillIconBot`,
};

/** As many as a quest reward has choices at most (Venom Draught); the game has them up to 15. */
const OPTION_NUMBERS = [1, 2, 3];

/** The game's own names: sprites of the UI image index, each a rectangle of a texture. */
export const TOOLTIP_ART: TooltipArt = {
  // In no table: found by the look of the game's tooltips, which draw the atlas tree's art for the passive tree too.
  options: {
    row: `${IN_GAME}/AtlasScreen/AtlasMultinodeButton`,
    numberFrame: `${IN_GAME}/AtlasScreen/AtlasMultinodeNumberFrame`,
    numberFramePicked: `${IN_GAME}/AtlasScreen/AtlasMultinodeNumberFrameActive`,
    numbers: OPTION_NUMBERS.map((number) => `${COMMON}/GoldenNumber${number}`),
    numbersPicked: OPTION_NUMBERS.map((number) => `${COMMON}/GoldenNumber${number}Hover`),
  },
  // In no table: laid over the game's own tooltips, the symbols, the bands and the eye come out the same. The symbols are the
  // 4K ones, crisper than the 44 pixels of the others.
  item: {
    modBand: `${SMART_HOVER}/HoverModBg`,
    desecratedSymbol: `${IN_GAME}/4K/VeiledItemSymbol`,
    desecratedBand: `${SMART_HOVER}/HoverModBgAbyss`,
    breachBand: `${SMART_HOVER}/HoverModBgBreach`,
    vaalSymbol: `${IN_GAME}/4K/VaalItemIcon`,
    hinekorasLock: `${IN_GAME}/HinekoraForesightPopupIcon`,
  },
  passive: {
    headers: {
      normal: passiveHeader('Normal'),
      notable: passiveHeader('Notable'),
      keystone: passiveHeader('Keystone'),
      jewel: passiveHeader('Jewel'),
    },
  },
  // The set Path of Building's gem tooltip draws, as gem-extractor's GEM_TOOLTIP_ART names it. The separator is the
  // `Gem` frame's (`ItemFrameType.Separator`); the others are in no table.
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
    border: `${SMART_HOVER}/HoverFrameGem`,
    supportBox: SUPPORT_BOX,
  },
  pin: {
    pin: `${COMMON}/FourButtonPinFlat`,
    close: `${COMMON}/FourButtonCloseFlat`,
    background: `${COMMON}/FourButtonPinFlatBg`,
    // Outlined, crisper drawn small: GGG's web tree draws these. The background has no 4K sprite.
    pin4k: `${COMMON}/4K/FourButtonPinFlat`,
    close4k: `${COMMON}/4K/FourButtonCloseFlat`,
  },
};

export type TooltipIconsResult = DdsIconsResult;

/** A sprite's name, or a three-part header's three. */
function spriteNames(sprite: string | HeaderArt): string[] {
  return typeof sprite === 'string' ? [sprite] : [sprite.left, sprite.middle, sprite.right];
}

/** The rectangle `left`, `top`, `width` x `height` of an image. */
function crop(image: RgbaImage, left: number, top: number, width: number, height: number): RgbaImage {
  const rgba = new Uint8Array(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const from = ((top + y) * image.width + left) * 4;

    rgba.set(image.rgba.subarray(from, from + width * 4), y * width * 4);
  }

  return { width, height, rgba };
}

/**
 * Columns `from` to `to` of an image, without the fully transparent rows and columns round what is drawn: the two boxes
 * sit at different places in their halves of the texture, so each is cut to its own extent and both come out alike.
 */
function drawnPart(image: RgbaImage, from: number, to: number): RgbaImage {
  const alpha = (x: number, y: number) => image.rgba[(y * image.width + x) * 4 + 3]!;
  const columnDrawn = (x: number) => Array.from({ length: image.height }, (_, y) => y).some((y) => alpha(x, y) > 0);
  const rowDrawn = (y: number) => Array.from({ length: to - from }, (_, x) => from + x).some((x) => alpha(x, y) > 0);
  const xs = Array.from({ length: to - from }, (_, x) => from + x).filter(columnDrawn);
  const ys = Array.from({ length: image.height }, (_, y) => y).filter(rowDrawn);

  return xs.length === 0 ? crop(image, from, 0, 0, 0) : crop(image, xs[0]!, ys[0]!, xs.at(-1)! - xs[0]! + 1, ys.at(-1)! - ys[0]! + 1);
}

/** The two skill boxes cut from the texture that holds both, each as a PNG under its own name; both missing when the patch lacks it. */
async function supportBoxes(source: SpriteSource, box: SupportBoxArt): Promise<TooltipIconsResult> {
  const both = await source.uiSprite(SUPPORT_BOXES_SPRITE);

  if (!both) {
    return iconsResult({}, [box.supportable, box.unsupportable]);
  }

  const half = Math.floor(both.width / 2);
  const png = (image: RgbaImage) => encodePng(image.width, image.height, image.rgba);

  return iconsResult(
    {
      [iconFile(box.supportable)]: png(drawnPart(both, 0, half)),
      [iconFile(box.unsupportable)]: png(drawnPart(both, half, both.width)),
    },
    [],
  );
}

/**
 * The image with its colours as a PNG has them. The game's texture holds them multiplied by the alpha, and adds them to
 * what is behind: a PNG of it as it is comes out too dark where it is half transparent, which a band is all over.
 */
function straightAlpha({ width, height, rgba }: RgbaImage): RgbaImage {
  return {
    width,
    height,
    rgba: rgba.map((value, i) => {
      const alpha = rgba[i - (i % 4) + 3]!;

      return i % 4 === 3 || alpha === 0 ? value : Math.min(255, Math.round((value * 255) / alpha));
    }),
  };
}

/** The symbols of an item's header, the bands of its mods and the eye of Hinekora's Lock, in {@link straightAlpha}. */
function itemIcons(source: SpriteSource, item: ItemArt): Promise<TooltipIconsResult> {
  const uiSprite = async (name: string): Promise<RgbaImage | null> => {
    const image = await source.uiSprite(name);

    return image && straightAlpha(image);
  };

  return decodeSpriteIcons({ uiSprite }, Object.values(item));
}

/**
 * Every sprite of `art` and of the item `frames`, every inline image (`images`) and every anointment item's icon as a PNG,
 * keyed by `iconFile` of its name or path: a UI sprite through the sprite index, a DDS path (an item's icon, some inline images) decoded as it
 * is. An image the patch lacks is skipped and reported.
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
    ...Object.values({ ...art.gem, supportBox: undefined }).flatMap((sprite) => (sprite ? spriteNames(sprite) : [])),
    ...(art.gem.supportBox ? [art.gem.supportBox.branch, art.gem.supportBox.lastBranch] : []),
    ...(art.options ? [art.options.row, art.options.numberFrame, art.options.numberFramePicked, ...art.options.numbers, ...art.options.numbersPicked] : []),
    art.pin.pin,
    art.pin.close,
    art.pin.background,
    // Optional in the type: an art written before the 4K sprites has none.
    ...[art.pin.pin4k, art.pin.close4k].filter((name): name is string => name !== undefined),
    ...Object.values(frames).flatMap((frame) => [frame.header, frame.headerDouble, frame.separator].flatMap(spriteNames)),
  ];

  return mergeIcons(
    ...(await Promise.all([
      decodeSpriteIcons(source, names),
      decodeDdsIcons(source, [...Object.values(anointments).map((item) => item.icon), ...inline.filter(isDds)]),
      art.item ? itemIcons(source, art.item) : iconsResult({}, []),
      art.gem.supportBox ? supportBoxes(source, art.gem.supportBox) : iconsResult({}, []),
    ])),
  );
}
