/**
 * Decodes the gem icons, item art, hover-art backgrounds, lineage socket art and tooltip art referenced by {@link GemData} to PNGs. No vendored fallback: an
 * unservable icon is skipped and reported. `SkillGems.UI_Image` switched in patch 4.5.5 from a DDS path to a UIImages
 * name (resolved via the sprite index); both decode here, keyed as the reference plus `.png`.
 */

import { decodeDdsIcons, decodeSpriteIcons } from '@poe2-toolkit/ggpk';
import type { DdsIconsResult, DdsSource, SpriteSource } from '@poe2-toolkit/ggpk';

import { GEM_TOOLTIP_ART } from './buildGems.js';
import type { Gem, GemData, GemTooltipArt } from './buildGems.js';

export type GemIconsResult = DdsIconsResult;

export type GemIconSource = DdsSource & SpriteSource;

function isDdsPath(reference: string): boolean {
  return reference.toLowerCase().endsWith('.dds');
}

/**
 * What {@link buildGemIcons} reads: gem data, where `tooltipArt` and a gem's `socketArt` may be missing, as in data put
 * together from the files of an older version; {@link GEM_TOOLTIP_ART} stands in for the first then.
 */
export type GemIconInput = Omit<GemData, 'tooltipArt' | 'gems' | 'kalguuranSupportLimits'> & {
  tooltipArt?: GemTooltipArt;
  gems: Record<string, Omit<Gem, 'socketArt'> & Partial<Pick<Gem, 'socketArt'>>>;
};

/** The source is responsible for path casing; keys keep the original case. */
export async function buildGemIcons(source: GemIconSource, data: GemIconInput): Promise<GemIconsResult> {
  const ddsPaths: string[] = [];
  // The tooltip art is a set of sprite names, drawn for every gem.
  const spriteNames: string[] = Object.values(data.tooltipArt ?? GEM_TOOLTIP_ART);

  for (const gem of Object.values(data.gems)) {
    for (const path of [gem.icon, gem.itemArt]) {
      if (path && isDdsPath(path)) {
        ddsPaths.push(path);
      }
    }

    if (gem.socketArt) {
      spriteNames.push(gem.socketArt.backing, gem.socketArt.item);
    }

    if (gem.hoverImage) {
      (isDdsPath(gem.hoverImage) ? ddsPaths : spriteNames).push(gem.hoverImage);
    }
  }

  const [fromPaths, fromSprites] = await Promise.all([
    decodeDdsIcons(source, ddsPaths),
    decodeSpriteIcons(source, spriteNames),
  ]);

  return {
    icons: { ...fromPaths.icons, ...fromSprites.icons },
    report: {
      packed: fromPaths.report.packed + fromSprites.report.packed,
      missing: fromPaths.report.missing + fromSprites.report.missing,
    },
  };
}
