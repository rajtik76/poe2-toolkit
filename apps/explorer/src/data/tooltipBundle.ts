import { iconFile } from '@poe2-toolkit/ggpk/icon-file';
import type { TooltipData } from '@poe2-toolkit/tooltip-core';
import { isRecord } from './fetchers';
import type { Fetchers } from './fetchers';

/** tooltip-extractor's output, as `extract-data.mjs` writes it under `tooltips/`. */
export interface TooltipSource {
  /** Patch the extract came from. */
  patch: string;
  /** tooltips.json, untouched. */
  data: TooltipData;
}

export async function loadTooltipSource(base: string, fetchers: Fetchers): Promise<TooltipSource> {
  const [meta, data] = await Promise.all([fetchers.json(`${base}/meta.json`), fetchers.json(`${base}/tooltips.json`)]);

  if (!isRecord(meta) || typeof meta.patch !== 'string') {
    throw new Error('tooltips meta.json has no patch');
  }

  if (!isRecord(data) || !isRecord(data.colours) || !isRecord(data.keywords) || !isRecord(data.art) || !isRecord(data.anointments)) {
    throw new Error('tooltips.json is not tooltip data');
  }

  return { patch: meta.patch, data: data as unknown as TooltipData };
}

/** Where a tooltip image is served from: a sprite name or a DDS path, under the PNG name the extractor gives it. */
export function tooltipArtUrl(base: string): (reference: string) => string {
  return (reference) => `${base}/icons/${iconFile(reference)}`;
}
