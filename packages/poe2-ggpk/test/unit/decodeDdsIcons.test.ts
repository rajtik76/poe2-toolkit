/** Unit coverage for the shared icon-decode loop every icon-shipping extractor (item, gem, rune) now delegates to instead of running its own copy. */

import { describe, expect, it } from 'vitest';

import { decodeDdsIcons, iconsResult, mergeIcons } from '../../src/decodeDdsIcons';
import type { DdsSource } from '../../src/decodeDdsIcons';
import type { RgbaImage } from '../../src/image/types';

function fakeSource(images: Record<string, RgbaImage>): DdsSource {
  return {
    dds: async (path: string) => images[path] ?? null,
  };
}

const RED_1X1: RgbaImage = { width: 1, height: 1, rgba: new Uint8Array([255, 0, 0, 255]) };

describe('decodeDdsIcons', () => {
  it('decodes each distinct path to a .png-keyed PNG buffer', async () => {
    const source = fakeSource({ 'Art/a.dds': RED_1X1 });

    const result = await decodeDdsIcons(source, ['Art/a.dds']);

    expect(Object.keys(result.icons)).toEqual(['Art/a.png']);
    expect(result.report).toEqual({ packed: 1, missing: 0, missingRefs: [] });
  });

  it('decodes a path only once when it repeats', async () => {
    let calls = 0;
    const source: DdsSource = {
      dds: async (path: string) => {
        calls += 1;

        return path === 'Art/a.dds' ? RED_1X1 : null;
      },
    };

    const result = await decodeDdsIcons(source, ['Art/a.dds', 'Art/a.dds', 'Art/a.dds']);

    expect(calls).toBe(1);
    expect(result.report.packed).toBe(1);
  });

  it('counts a path the source cannot serve as missing, never substituted', async () => {
    const source = fakeSource({});

    const result = await decodeDdsIcons(source, ['Art/missing.dds']);

    expect(result.icons).toEqual({});
    expect(result.report).toEqual({ packed: 0, missing: 1, missingRefs: ['Art/missing.dds'] });
  });

  it('mixes packed and missing across several paths', async () => {
    const source = fakeSource({ 'Art/a.dds': RED_1X1, 'Art/b.dds': RED_1X1 });

    const result = await decodeDdsIcons(source, ['Art/z.dds', 'Art/a.dds', 'Art/missing.dds', 'Art/b.dds']);

    expect(Object.keys(result.icons).sort()).toEqual(['Art/a.png', 'Art/b.png']);
    expect(result.report).toEqual({ packed: 2, missing: 2, missingRefs: ['Art/missing.dds', 'Art/z.dds'] });
  });

  it('applies the transform hook before encoding, keyed by the original dds path', async () => {
    const source = fakeSource({ 'Art/a.dds': RED_1X1 });
    const seen: { img: RgbaImage; ddsPath: string }[] = [];

    await decodeDdsIcons(source, ['Art/a.dds'], (img, ddsPath) => {
      seen.push({ img, ddsPath });

      return { ...img, rgba: new Uint8Array([0, 255, 0, 255]) };
    });

    expect(seen).toEqual([{ img: RED_1X1, ddsPath: 'Art/a.dds' }]);
  });

  it('returns an empty result for no paths', async () => {
    const result = await decodeDdsIcons(fakeSource({}), []);

    expect(result).toEqual({ icons: {}, report: { packed: 0, missing: 0, missingRefs: [] } });
  });

  it('decodes distinct paths concurrently, up to the concurrency cap', async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const source: DdsSource = {
      dds: async (path: string) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);

        await Promise.resolve();

        inFlight -= 1;

        return path === 'Art/miss.dds' ? null : RED_1X1;
      },
    };

    const paths = Array.from({ length: 10 }, (_, i) => `Art/${i}.dds`);

    const result = await decodeDdsIcons(source, paths, undefined, 4);

    expect(maxInFlight).toBe(4);
    expect(result.report).toEqual({ packed: 10, missing: 0, missingRefs: [] });
  });
});

describe('mergeIcons', () => {
  it('puts the icons and the reports of several results together', () => {
    const png = Buffer.from([1]);

    expect(mergeIcons(iconsResult({ 'a.png': png }, ['z', 'b']), iconsResult({ 'c.png': png }, ['d']))).toEqual({
      icons: { 'a.png': png, 'c.png': png },
      report: { packed: 2, missing: 3, missingRefs: ['b', 'd', 'z'] },
    });
  });
});
