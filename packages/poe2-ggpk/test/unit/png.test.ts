/** The PNG codec round-trips; its bytes are pinned by the tree extractor's golden PNG hashes. */

import { deflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { decodePng, encodePng } from '../../src/image/png';

function sampleImage(width: number, height: number, seed: number): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  let state = seed >>> 0;

  for (let i = 0; i < rgba.length; i++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    rgba[i] = state & 0xff;
  }

  return rgba;
}

describe('PNG codec', () => {
  it('round-trips RGBA losslessly', () => {
    const rgba = sampleImage(37, 19, 1);
    const decoded = decodePng(encodePng(37, 19, rgba));

    expect(decoded.width).toBe(37);
    expect(decoded.height).toBe(19);
    expect([...decoded.rgba]).toEqual([...rgba]);
  });

  it('skips chunks it does not read', () => {
    const png = encodePng(2, 1, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]));
    // A tEXt chunk between the signature and IHDR: length 2, type, data, then a CRC the decoder never checks.
    const text = Buffer.from([0, 0, 0, 2, 0x74, 0x45, 0x58, 0x74, 0x61, 0x62, 0, 0, 0, 0]);
    const withText = Buffer.concat([png.subarray(0, 8), text, png.subarray(8)]);

    expect([...decodePng(withText).rgba]).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});

const CRC_FREE = Buffer.alloc(4); // the decoder does not check CRCs

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);

  return Buffer.concat([length, Buffer.from(type, 'ascii'), data, CRC_FREE]);
}

/** A PNG whose scanlines are given already filtered, so each test controls the filter type of every row. */
function pngOf(width: number, height: number, colorType: number, filtered: number[][]): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = colorType;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.from(filtered.flat()))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** The PNG spec's Paeth predictor. */
function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);

  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Filters one scanline the way an encoder does: each byte minus its predictor, from the left (a), above (b) and upper left (c). */
function filterRow(type: number, row: number[], above: number[], bpp: number): number[] {
  return [type, ...row.map((x, i) => {
    const a = i >= bpp ? row[i - bpp]! : 0;
    const b = above[i]!;
    const c = i >= bpp ? above[i - bpp]! : 0;
    const predictor = [0, a, b, (a + b) >> 1, paeth(a, b, c)][type]!;

    return (x - predictor) & 0xff;
  })];
}

describe('PNG filters', () => {
  // Two RGBA pixels per row; values chosen so that sums wrap past 255 and the predictors differ from each other.
  const rows = [
    [10, 200, 30, 255, 250, 20, 130, 128],
    [20, 190, 40, 255, 5, 240, 120, 64],
    [30, 180, 250, 0, 15, 230, 110, 1],
    [40, 170, 60, 255, 25, 220, 100, 2],
    [50, 160, 70, 255, 35, 210, 90, 3],
  ];
  const zeros = Array<number>(8).fill(0);

  it.each([
    [0, 'none'],
    [1, 'sub'],
    [2, 'up'],
    [3, 'average'],
    [4, 'paeth'],
  ])('reads filter type %d (%s) on every row', (type) => {
    const filtered = rows.map((row, y) => filterRow(type, row, y === 0 ? zeros : rows[y - 1]!, 4));
    const decoded = decodePng(pngOf(2, rows.length, 6, filtered));

    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(rows.length);
    expect([...decoded.rgba]).toEqual(rows.flat());
  });

  it('reads a different filter type on each row', () => {
    const filtered = rows.map((row, y) => filterRow(y, row, y === 0 ? zeros : rows[y - 1]!, 4));

    expect([...decodePng(pngOf(2, rows.length, 6, filtered)).rgba]).toEqual(rows.flat());
  });

  it('reads RGB and gives each pixel a full alpha', () => {
    const rgb = [
      [1, 2, 3, 250, 251, 252],
      [10, 20, 30, 40, 50, 60],
    ];
    const filtered = rgb.map((row, y) => filterRow(4, row, y === 0 ? Array<number>(6).fill(0) : rgb[y - 1]!, 3));

    expect([...decodePng(pngOf(2, 2, 2, filtered)).rgba]).toEqual([1, 2, 3, 255, 250, 251, 252, 255, 10, 20, 30, 255, 40, 50, 60, 255]);
  });

  it('reads greyscale as grey on all three colour channels', () => {
    const grey = [[0, 128, 255]];

    expect([...decodePng(pngOf(3, 1, 0, [filterRow(1, grey[0]!, [0, 0, 0], 1)])).rgba]).toEqual([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
  });
});
