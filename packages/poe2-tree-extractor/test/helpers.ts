/** Small filesystem + hashing helpers shared by the characterization suites. */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { decodePng } from '@poe2-toolkit/ggpk';

export function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export function readJson<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export interface ManifestEntry {
  sha256: string;
  path: string;
}

/** Parse a `shasum -a 256` manifest ("<hash>  <relative/path>" per line). */
export function parseShaManifest(text: string): ManifestEntry[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [sha256, ...rest] = line.split(/\s+/);

      return { sha256: sha256 ?? '', path: rest.join(' ') };
    });
}

/**
 * Whether a PNG is the golden one: byte for byte, or, where the golden data is of a release before 6.0.0, its pixels with
 * the colours divided by the alpha. Those releases wrote the game's textures as they are, multiplied by it (#144).
 */
export function isGoldenPng(png: Buffer, goldenPath: string): boolean {
  const golden = readFileSync(goldenPath);

  if (png.equals(golden)) {
    return true;
  }

  const [now, before] = [decodePng(png), decodePng(golden)];
  const { rgba } = before;

  return now.width === before.width && now.height === before.height && now.rgba.every((value, i) => {
    const alpha = rgba[i - (i % 4) + 3]!;

    return value === (i % 4 === 3 || alpha === 0 ? rgba[i]! : Math.min(255, Math.round((rgba[i]! * 255) / alpha)));
  });
}
