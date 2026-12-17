/** The PNG codec round-trips; its bytes are pinned by the tree extractor's golden PNG hashes. */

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

});
