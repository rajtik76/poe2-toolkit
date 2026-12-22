import type { Gem, GemIconsResult, GemRequirement, GemScaling, GemTooltipArt } from '@poe2-toolkit/gem-extractor';
import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';

/** The gem extractor's output, as scripts/extract-data.mjs writes it: each file untouched. */
export interface GemSource {
  /** Patch the extract came from. */
  patch: string;
  /** gems.json: `GemData.gems`. */
  gems: Record<string, Gem>;
  /** gem_requirements.json: `GemData.requirements`. */
  requirements: Record<string, GemRequirement>;
  /** gem_scaling.json: `GemData.scaling`. */
  scaling: Record<string, GemScaling>;
  /** gem_tooltip_art.json: `GemData.tooltipArt`, the art every gem tooltip is drawn with. */
  tooltipArt: GemTooltipArt;
  /** report.json: `GemIconsResult.report`, which the CLI only prints. */
  report: GemIconsResult['report'];
}

const FILES = ['meta', 'gems', 'gem_requirements', 'gem_scaling', 'gem_tooltip_art', 'report'] as const;

export async function loadGemSource(base: string, fetchers: Fetchers): Promise<GemSource> {
  const [meta, gems, requirements, scaling, tooltipArt, report] = await Promise.all(FILES.map((name) => fetchers.json(`${base}/${name}.json`)));

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('meta.json has no patch');
  }

  const files = [
    ['gems', gems],
    ['gem_requirements', requirements],
    ['gem_scaling', scaling],
    ['gem_tooltip_art', tooltipArt],
    ['report', report],
  ] as const;

  for (const [name, value] of files) {
    if (!isRecord(value)) {
      throw new Error(`${name}.json is not an object`);
    }
  }

  return {
    patch: meta.patch,
    gems: gems as GemSource['gems'],
    requirements: requirements as GemSource['requirements'],
    scaling: scaling as GemSource['scaling'],
    tooltipArt: tooltipArt as GemSource['tooltipArt'],
    report: report as GemSource['report'],
  };
}

/** Where the PNG for a reference in the gem data (`icon`, `hoverImage`) is served: icons/ plus the toolkit's file name. */
export function gemArtUrl(base: string): (reference: string) => string {
  return (reference) => `${base}/icons/${encodeURI(iconFile(reference))}`;
}

/** The references of a gem's images, all that gem-extractor decodes for it; data from before gem-extractor 2.14 has no `socketArt`. */
export function gemArt(gem: Pick<Gem, 'icon' | 'itemArt' | 'socketArt'> & Partial<Pick<Gem, 'hoverImage'>>): (string | null)[] {
  return [gem.icon, gem.hoverImage ?? null, gem.itemArt, gem.socketArt?.backing ?? null, gem.socketArt?.item ?? null];
}
