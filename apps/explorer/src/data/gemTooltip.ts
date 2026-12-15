import type { Gem } from '@poe2-toolkit/gem-extractor';
import { supportPanel } from '@poe2-toolkit/gem-extractor/skill-types';
import type { TooltipInput } from '@poe2-toolkit/tooltip-core';
import { gemArtUrl } from './gemBundle';
import type { GemSource } from './gemBundle';
import { samplePanelSkills } from './sampleBuild';
import { tooltipArtUrl } from './tooltipBundle';

/**
 * What buildTooltip is given for a gem: its entries in the three maps, under the gem's key, as gem-extractor writes
 * them, and for a support the sample character's skills split by `supportPanel`. No level: the tooltip spans the gem's
 * levels. Null for a key the data does not have.
 */
export function gemTooltipInput(source: GemSource, key: string, level?: number): Extract<TooltipInput, { kind: 'gem' }> | null {
  const gem = Object.hasOwn(source.gems, key) ? source.gems[key] : undefined;

  if (!gem) {
    return null;
  }

  const scaling = source.scaling[key];
  const requirement = source.requirements[key];

  return {
    kind: 'gem',
    gem,
    ...(scaling && { scaling }),
    ...(requirement && { requirement }),
    ...(level !== undefined && { level }),
    ...(gem.supportRule && { supportPanel: supportPanel(gem.supportRule, samplePanelSkills(source)) }),
  };
}

/** What a gem tooltip's images are looked up from: its gem, and a support's boxes. */
export interface GemArtInput {
  gem: Pick<Gem, 'hoverImage' | 'icon' | 'itemArt'>;
  supportPanel?: Extract<TooltipInput, { kind: 'gem' }>['supportPanel'];
}

/**
 * Where a gem tooltip's images are served: the gem's own (its hover image and icon) and the icons of the skills in a
 * support's boxes from gem-extractor's icons, everything else (title bar, icon frame, separator, band, the common
 * background, an inline image, which can be a DDS path too) from tooltip-extractor's.
 */
export function gemTooltipArtUrl(gemBase: string, tooltipBase: string, { gem, supportPanel }: GemArtInput): (reference: string) => string {
  const gemArt = gemArtUrl(gemBase);
  const tooltipArt = tooltipArtUrl(tooltipBase);
  const rows = supportPanel ? [...supportPanel.supportable, ...supportPanel.unsupportable] : [];
  const own = new Set([gem.hoverImage, gem.icon, gem.itemArt, ...rows.map((row) => row.icon)]);

  return (reference) => (own.has(reference) ? gemArt(reference) : tooltipArt(reference));
}
