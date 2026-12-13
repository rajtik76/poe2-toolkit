import type { Gem, GemIconsResult, GemRequirement, GemScaling } from '@poe2-toolkit/gem-extractor';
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
  /** report.json: `GemIconsResult.report`, which the CLI only prints. */
  report: GemIconsResult['report'];
}

const FILES = ['meta', 'gems', 'gem_requirements', 'gem_scaling', 'report'] as const;

export async function loadGemSource(base: string, fetchers: Fetchers): Promise<GemSource> {
  const [meta, gems, requirements, scaling, report] = await Promise.all(FILES.map((name) => fetchers.json(`${base}/${name}.json`)));

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('meta.json has no patch');
  }

  for (const [name, value] of [['gems', gems], ['gem_requirements', requirements], ['gem_scaling', scaling], ['report', report]] as const) {
    if (!isRecord(value)) {
      throw new Error(`${name}.json is not an object`);
    }
  }

  return {
    patch: meta.patch,
    gems: gems as GemSource['gems'],
    requirements: requirements as GemSource['requirements'],
    scaling: scaling as GemSource['scaling'],
    report: report as GemSource['report'],
  };
}

/** Where the PNG for a reference in the gem data (`icon`, `hoverImage`) is served: icons/ plus the toolkit's file name. */
export function gemArtUrl(base: string): (reference: string) => string {
  return (reference) => `${base}/icons/${encodeURI(iconFile(reference))}`;
}
