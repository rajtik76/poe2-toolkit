import { supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
import { supportBrackets } from '@poe2-toolkit/gem-extractor/support-requirement';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { GemLink, TooltipData, TooltipInput } from '@poe2-toolkit/tooltip-core';
import type { GemPopup } from '@poe2-toolkit/tooltip-react';
import { gemArtUrl } from './gemBundle';
import type { GemSource } from './gemBundle';
import { SAMPLE_SKILLS, samplePanelSkills, sampleSocketed, sampleSupports } from './sampleBuild';
import { tooltipArtUrl } from './tooltipBundle';

/**
 * What buildTooltip is given for a gem: its entries in the three maps, under the gem's key, as gem-extractor writes
 * them, and for a support the sample character's skills split by `supportPanel` and the brackets of its requirement
 * row from the supports socketed in them (`supportBrackets`). No level: the tooltip spans the gem's levels. Null for a
 * key the data does not have.
 */
export function gemTooltipInput(
  source: GemSource,
  key: string,
  level?: number,
  skills = SAMPLE_SKILLS,
): Extract<TooltipInput, { kind: 'gem' }> | null {
  const gem = Object.hasOwn(source.gems, key) ? source.gems[key] : undefined;

  if (!gem) {
    return null;
  }

  const scaling = source.scaling[key];
  const requirement = source.requirements[key];
  const brackets = supportBrackets(gem, sampleSupports(source, skills), { isSocketed: sampleSocketed(key, skills) });

  return {
    kind: 'gem',
    id: key,
    // The gem's own entries of the three maps: the whole maps do too, but the sheets show this input.
    gemData: { gems: { [key]: gem }, ...(scaling && { scaling: { [key]: scaling } }), ...(requirement && { requirements: { [key]: requirement } }) },
    ...(level !== undefined && { level }),
    ...(gem.supportRule && { supportPanel: supportPanel(gem.supportRule, samplePanelSkills(source, skills)) }),
    ...(brackets && { supportBrackets: brackets }),
  };
}

/** What a gem tooltip's images are looked up from: its gem, and a support's boxes. */
export type GemArtInput = Pick<Extract<TooltipInput, { kind: 'gem' }>, 'id' | 'gemData' | 'supportPanel'>;

/**
 * Where a gem tooltip's images are served: the gem's own (its hover image and icon) and the icons of the skills in a
 * support's boxes from gem-extractor's icons, everything else (title bar, icon frame, separator, band, the common
 * background, an inline image, which can be a DDS path too) from tooltip-extractor's.
 */
export function gemTooltipArtUrl(gemBase: string, tooltipBase: string, { id, gemData, supportPanel }: GemArtInput): (reference: string) => string {
  // An input is made for a gem the data has alone.
  const gem = gemData.gems[id]!;
  const gemArt = gemArtUrl(gemBase);
  const tooltipArt = tooltipArtUrl(tooltipBase);
  const rows = supportPanel ? [...supportPanel.supportable, ...supportPanel.unsupportable] : [];
  const own = new Set([gem.hoverImage, gem.icon, gem.itemArt, ...rows.map((row) => row.icon)]);

  return (reference) => (own.has(reference) ? gemArt(reference) : tooltipArt(reference));
}

/**
 * The tooltip of a gem an item's skill links (tooltip-react's `gemTooltip`): the gem's, from gem-extractor's data, at
 * the level the item gives or over its levels, with the gem's own images. None without the gems, for a key they lack,
 * or when the tooltip data cannot build a gem's tooltip.
 */
export function gemPopupOf(
  gems: GemSource | null,
  tooltips: TooltipData,
  gemBase: string,
  tooltipBase: string,
): (gem: GemLink) => GemPopup | null {
  return ({ key, level }) => {
    const input = gems === null ? null : gemTooltipInput(gems, key, level);

    if (input === null) {
      return null;
    }

    try {
      return { tooltip: buildTooltip(input, tooltips), artUrl: gemTooltipArtUrl(gemBase, tooltipBase, input) };
    } catch {
      return null;
    }
  };
}
