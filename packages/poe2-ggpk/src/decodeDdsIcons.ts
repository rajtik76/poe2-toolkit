/** Shared loop of the item, gem and rune extractors: decode distinct DDS paths to PNG, skip and report what the source can't serve. */

import type { GgpkImageSource } from './cdnSource.js';
import { iconFile } from './iconFile/index.js';
import { encodePng } from './image/png.js';
import type { RgbaImage } from './image/types.js';
import { mapConcurrent } from './mapConcurrent.js';

export type DdsSource = Pick<GgpkImageSource, 'dds'>;

export interface IconsReport {
  packed: number;
  missing: number;
  /** What `missing` counts: the references skipped, as they were asked for, in alphabetical order. */
  missingRefs: string[];
}

export interface DdsIconsResult {
  icons: Record<string, Buffer>;
  report: IconsReport;
}

/** The result of a decode: its icons, and the references it skipped. */
export function iconsResult(icons: Record<string, Buffer>, missingRefs: readonly string[]): DdsIconsResult {
  return { icons, report: { packed: Object.keys(icons).length, missing: missingRefs.length, missingRefs: [...missingRefs].sort() } };
}

/** Several results as one, for an extractor that decodes both DDS paths and sprite names. */
export function mergeIcons(...parts: readonly DdsIconsResult[]): DdsIconsResult {
  return iconsResult(
    Object.assign({}, ...parts.map((part) => part.icons)) as Record<string, Buffer>,
    parts.flatMap((part) => part.report.missingRefs),
  );
}

const DEFAULT_CONCURRENCY = 16;

/**
 * Skips (and names in `report.missingRefs`) paths the patch lacks or the decoder can't read, never substituting a vendored
 * asset. A failed fetch rejects the whole call (see {@link GgpkSource.file}).
 * Duplicates decode once. `transform` runs on the decoded image before encoding. Up to `concurrency` decodes run at once.
 */
export async function decodeDdsIcons(
  source: DdsSource,
  ddsPaths: Iterable<string>,
  transform?: (img: RgbaImage, ddsPath: string) => RgbaImage,
  concurrency = DEFAULT_CONCURRENCY,
): Promise<DdsIconsResult> {
  const icons: Record<string, Buffer> = {};
  const missing: string[] = [];

  const paths = [...new Set(ddsPaths)];

  await mapConcurrent(paths, concurrency, async (ddsPath) => {
    const decoded = await source.dds(ddsPath);

    if (!decoded) {
      missing.push(ddsPath);

      return;
    }

    const img = transform ? transform(decoded, ddsPath) : decoded;

    icons[iconFile(ddsPath)] = encodePng(img.width, img.height, img.rgba);
  });

  return iconsResult(icons, missing);
}
