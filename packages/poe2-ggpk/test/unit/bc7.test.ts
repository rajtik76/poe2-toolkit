/**
 * BC7 block decoder against hand-built blocks. Each block is packed field by field in the order the D3D11 BC7 spec lays
 * out its mode (mode bits, partition, rotation, index selector, endpoints by component, p-bits, indices), least
 * significant bit first. Expected pixels are worked out from the spec: an endpoint is its raw bits plus the p-bit,
 * widened to 8 bits by repeating its top bits, and a pixel is (a * (64 - w) + b * w + 32) >> 6 with the weight w taken
 * from the 2-bit (0, 21, 43, 64), 3-bit (0, 9, 18, 27, 37, 46, 55, 64) or 4-bit (0, 4, 9, 13, 17, 21, 26, 30, 34, 38,
 * 43, 47, 51, 55, 60, 64) table by the pixel's index.
 */

import { describe, expect, it } from 'vitest';

import { decodeBc7Block } from '../../src/image/bc7';
import { decodeDds } from '../../src/image/dds';

/** Packs fields LSB first into a 16-byte block. */
class BlockWriter {
  private readonly bytes = new Uint8Array(16);
  private bit = 0;

  write(value: number, bits: number): this {
    for (let i = 0; i < bits; i++) {
      this.bytes[this.bit >> 3]! |= ((value >> i) & 1) << (this.bit & 7);
      this.bit++;
    }

    return this;
  }

  /** Mode m is m zero bits and a one: the lowest set bit of the first byte names the mode. */
  mode(m: number): this {
    return this.write(1 << m, m + 1);
  }

  /** One value per field, each `bits` wide. */
  fields(values: number[], bits: number): this {
    values.forEach((value) => this.write(value, bits));

    return this;
  }

  /** The pixel indices; an anchor pixel's index drops its top bit, which must be 0. */
  indices(values: number[], bits: number, anchors: number[]): this {
    values.forEach((value, pixel) => {
      const width = anchors.includes(pixel) ? bits - 1 : bits;
      expect(value >> width, `index of pixel ${pixel} fits ${width} bits`).toBe(0);
      this.write(value, width);
    });

    return this;
  }

  done(): Uint8Array {
    expect(this.bit).toBe(128);

    return this.bytes;
  }
}

/** Decodes one block into a 4x4 image. */
function decode(block: Uint8Array): Uint8Array {
  const rgba = new Uint8Array(4 * 4 * 4);
  decodeBc7Block(block, 0, rgba, 4, 4, 0, 0);

  return rgba;
}

function pixel(rgba: Uint8Array, i: number): number[] {
  return [...rgba.subarray(i * 4, i * 4 + 4)];
}

describe('decodeBc7Block', () => {
  it('mode 0: three subsets, 4-bit endpoints with a p-bit each, 3-bit indices', () => {
    // Partition 0 is 0011 0011 0211 2222: pixel 0 is in subset 0, pixel 2 in 1, pixel 9 in 2; the anchors are pixels 0, 3 and 15.
    const block = new BlockWriter()
      .mode(0)
      .write(0, 4)
      .fields([0, 15, 0, 15, 8, 1], 4) // R: s0e0, s0e1, s1e0, s1e1, s2e0, s2e1
      .fields([0, 0, 15, 15, 8, 2], 4) // G
      .fields([15, 0, 0, 15, 8, 3], 4) // B
      .fields([0, 1, 1, 0, 0, 1], 1) // p-bits, one per endpoint
      // Every pixel takes index 7 (weight 64, the second endpoint), except the anchors, whose index is 0.
      .indices([0, 7, 7, 0, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 0], 3, [0, 3, 15])
      .done();
    const rgba = decode(block);

    // 4 bits plus the p-bit make 5 bits; v widens to (v << 3) | (v >> 2). Alpha is opaque in this mode.
    // s0e0: p 0: R 0, G 0, B 30 -> 247. s0e1: p 1: R 31 -> 255, G 1 -> 8, B 1 -> 8.
    expect(pixel(rgba, 0)).toEqual([0, 0, 247, 255]); // anchor: index 0, endpoint 0
    expect(pixel(rgba, 1)).toEqual([255, 8, 8, 255]); // subset 0, endpoint 1
    // s1e0: p 1: R 1 -> 8, G 31 -> 255, B 1 -> 8. s1e1: p 0: all 30 -> 247.
    expect(pixel(rgba, 3)).toEqual([8, 255, 8, 255]);
    expect(pixel(rgba, 2)).toEqual([247, 247, 247, 255]);
    // s2e0: p 0: 8 -> 16 -> 132. s2e1: p 1: R 3 -> 24, G 5 -> 41, B 7 -> 57.
    expect(pixel(rgba, 15)).toEqual([132, 132, 132, 255]);
    expect(pixel(rgba, 9)).toEqual([24, 41, 57, 255]);
  });

  it('mode 1: two subsets, 6-bit endpoints with one shared p-bit per subset, 3-bit indices', () => {
    // Partition 18 is 0000 0000 1000 1110, with the second subset's anchor at pixel 8.
    const index = [0, 1, 7, 0, 0, 0, 0, 0, 3, 0, 0, 0, 7, 4, 1, 5];
    const block = new BlockWriter()
      .mode(1)
      .write(18, 6)
      .fields([0, 63, 10, 40], 6) // R: s0e0, s0e1, s1e0, s1e1
      .fields([63, 0, 20, 50], 6)
      .fields([32, 32, 30, 60], 6)
      .fields([1, 0], 1) // p-bit of subset 0, then of subset 1
      .indices(index, 3, [0, 8])
      .done();
    const rgba = decode(block);

    // Subset 0 has p 1: 7 bits widen to (v << 1) | (v >> 6). e0 = (1 -> 2, 127 -> 255, 65 -> 131), e1 = (127 -> 255, 1 -> 2, 65 -> 131).
    // Subset 1 has p 0: e0 = (20, 40, 60) -> (40, 80, 120), e1 = (80, 100, 120) -> (161, 201, 241).
    expect(pixel(rgba, 0)).toEqual([2, 255, 131, 255]); // weight 0
    // Pixel 1, weight 9: R (2 * 55 + 255 * 9 + 32) >> 6 = 38, G (255 * 55 + 2 * 9 + 32) >> 6 = 219, B stays 131.
    expect(pixel(rgba, 1)).toEqual([38, 219, 131, 255]);
    expect(pixel(rgba, 2)).toEqual([255, 2, 131, 255]); // weight 64
    // Pixel 8, weight 27: R (40 * 37 + 161 * 27 + 32) >> 6 = 91, G (80 * 37 + 201 * 27 + 32) >> 6 = 131, B (120 * 37 + 241 * 27 + 32) >> 6 = 171.
    expect(pixel(rgba, 8)).toEqual([91, 131, 171, 255]);
    expect(pixel(rgba, 12)).toEqual([161, 201, 241, 255]);
    // Pixel 13, weight 37: 40 * 27 + 161 * 37 -> 110, 80 * 27 + 201 * 37 -> 150, 120 * 27 + 241 * 37 -> 190.
    expect(pixel(rgba, 13)).toEqual([110, 150, 190, 255]);
    // Pixel 15 is in subset 0, weight 46: R (2 * 18 + 255 * 46 + 32) >> 6 = 184, G (255 * 18 + 2 * 46 + 32) >> 6 = 73.
    expect(pixel(rgba, 15)).toEqual([184, 73, 131, 255]);
  });

  it('mode 2: three subsets, 5-bit endpoints without p-bits, 2-bit indices', () => {
    // Partition 0 as in mode 0: anchors at pixels 0, 3 and 15, which take index 1 (weight 21); the rest take 3 (weight 64).
    const block = new BlockWriter()
      .mode(2)
      .write(0, 6)
      .fields([31, 0, 0, 1, 16, 31], 5)
      .fields([0, 31, 0, 2, 16, 31], 5)
      .fields([0, 0, 31, 3, 16, 0], 5)
      .indices([1, 3, 3, 1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 1], 2, [0, 3, 15])
      .done();
    const rgba = decode(block);

    // 5 bits widen to (v << 3) | (v >> 2): 31 -> 255, 16 -> 132, 1 -> 8, 2 -> 16, 3 -> 24.
    // Pixel 0: (255, 0, 0) to (0, 255, 0) at weight 21: R (255 * 43 + 32) >> 6 = 171, G (255 * 21 + 32) >> 6 = 84.
    expect(pixel(rgba, 0)).toEqual([171, 84, 0, 255]);
    expect(pixel(rgba, 1)).toEqual([0, 255, 0, 255]);
    expect(pixel(rgba, 2)).toEqual([8, 16, 24, 255]); // subset 1, second endpoint
    // Pixel 3: (0, 0, 255) to (8, 16, 24) at 21: R (8 * 21 + 32) >> 6 = 3, G (16 * 21 + 32) >> 6 = 5, B (255 * 43 + 24 * 21 + 32) >> 6 = 179.
    expect(pixel(rgba, 3)).toEqual([3, 5, 179, 255]);
    expect(pixel(rgba, 9)).toEqual([255, 255, 0, 255]); // subset 2, second endpoint
    // Pixel 15: (132, 132, 132) to (255, 255, 0) at 21: R, G (132 * 43 + 255 * 21 + 32) >> 6 = 172, B (132 * 43 + 32) >> 6 = 89.
    expect(pixel(rgba, 15)).toEqual([172, 172, 89, 255]);
  });

  it('mode 3: two subsets, 7-bit endpoints with a p-bit each, 2-bit indices', () => {
    // Partition 17 is 0111 0001 0000 0000: subset 1 is pixels 1, 2, 3 and 7, anchored at pixel 2.
    const index = [0, 3, 1, 0, 2, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0];
    const block = new BlockWriter()
      .mode(3)
      .write(17, 6)
      .fields([0, 127, 64, 0], 7)
      .fields([0, 127, 32, 0], 7)
      .fields([0, 127, 16, 127], 7)
      .fields([1, 0, 1, 1], 1)
      .indices(index, 2, [0, 2])
      .done();
    const rgba = decode(block);

    // 7 bits plus the p-bit make 8, so no widening: s0e0 = (1, 1, 1), s0e1 = (254, 254, 254), s1e0 = (129, 65, 33), s1e1 = (1, 1, 255).
    expect(pixel(rgba, 0)).toEqual([1, 1, 1, 255]);
    expect(pixel(rgba, 5)).toEqual([1, 1, 1, 255]); // subset 0, weight 0
    expect(pixel(rgba, 4)).toEqual([171, 171, 171, 255]); // subset 0 at 43: (1 * 21 + 254 * 43 + 32) >> 6
    expect(pixel(rgba, 1)).toEqual([1, 1, 255, 255]); // subset 1 at 64
    // Pixel 2 at 21: R (129 * 43 + 1 * 21 + 32) >> 6 = 87, G (65 * 43 + 21 + 32) >> 6 = 44, B (33 * 43 + 255 * 21 + 32) >> 6 = 106.
    expect(pixel(rgba, 2)).toEqual([87, 44, 106, 255]);
    // Pixel 7 at 43: R (129 * 21 + 1 * 43 + 32) >> 6 = 43, G (65 * 21 + 43 + 32) >> 6 = 22, B (33 * 21 + 255 * 43 + 32) >> 6 = 182.
    expect(pixel(rgba, 7)).toEqual([43, 22, 182, 255]);
  });

  describe('mode 4: separate colour and alpha indices, with rotation and an index selector', () => {
    function mode4(rotation: number, selector: number): Uint8Array {
      const color = Array.from({ length: 16 }, (_, i) => i % 4);
      const alpha = Array.from({ length: 16 }, (_, i) => i % 8);

      return new BlockWriter()
        .mode(4)
        .write(rotation, 2)
        .write(selector, 1)
        .fields([31, 0], 5) // R
        .fields([0, 31], 5) // G
        .fields([16, 8], 5) // B
        .fields([63, 0], 6) // A
        .indices(color, 2, [0]) // the 2-bit set comes first in the stream
        .indices(alpha, 3, [0])
        .done();
    }

    // Endpoints widen to e0 = (255, 0, 132, 255) and e1 = (0, 255, 66, 0): 5-bit 16 -> 132 and 8 -> 66, 6-bit 63 -> 255.
    // Pixel 5 has a 2-bit index 1 (weight 21) and a 3-bit index 5 (weight 46).
    it('takes colour from the 2-bit set and alpha from the 3-bit set by default', () => {
      // R (255 * 43 + 32) >> 6 = 171, G (255 * 21 + 32) >> 6 = 84, B (132 * 43 + 66 * 21 + 32) >> 6 = 110, A (255 * 18 + 32) >> 6 = 72.
      expect(pixel(decode(mode4(0, 0)), 5)).toEqual([171, 84, 110, 72]);
    });

    it('swaps the two sets when the index selector is set', () => {
      // Colour at weight 46: R (255 * 18 + 32) >> 6 = 72, G (255 * 46 + 32) >> 6 = 183, B (132 * 18 + 66 * 46 + 32) >> 6 = 85. Alpha at 21: 171.
      expect(pixel(decode(mode4(0, 1)), 5)).toEqual([72, 183, 85, 171]);
    });

    it.each([
      [1, [72, 84, 110, 171]], // alpha trades places with red
      [2, [171, 72, 110, 84]], // with green
      [3, [171, 84, 72, 110]], // with blue
    ])('rotation %d trades alpha with one colour channel', (rotation, expected) => {
      expect(pixel(decode(mode4(rotation, 0)), 5)).toEqual(expected);
    });
  });

  it('mode 5: 7-bit colour, 8-bit alpha, each with its own 2-bit indices', () => {
    const color = Array.from({ length: 16 }, (_, i) => i % 4);
    const alpha = Array.from({ length: 16 }, (_, i) => (4 - (i % 4)) % 4); // 0, 3, 2, 1 per row
    const block = new BlockWriter()
      .mode(5)
      .write(0, 2)
      .fields([127, 0], 7)
      .fields([0, 127], 7)
      .fields([64, 1], 7)
      .fields([200, 100], 8)
      .indices(color, 2, [0])
      .indices(alpha, 2, [0])
      .done();
    const rgba = decode(block);

    // 7 bits widen to (v << 1) | (v >> 6): e0 = (255, 0, 129), e1 = (0, 255, 2); alpha stays 200 and 100.
    expect(pixel(rgba, 0)).toEqual([255, 0, 129, 200]);
    // Pixel 1: colour weight 21, alpha index 3 (weight 64): R 171, G 84, B (129 * 43 + 2 * 21 + 32) >> 6 = 87, A 100.
    expect(pixel(rgba, 1)).toEqual([171, 84, 87, 100]);
    // Pixel 2: colour weight 43, alpha index 2 (weight 43): R (255 * 21 + 32) >> 6 = 84, G 171, B (129 * 21 + 2 * 43 + 32) >> 6 = 44, A (200 * 21 + 100 * 43 + 32) >> 6 = 133.
    expect(pixel(rgba, 2)).toEqual([84, 171, 44, 133]);
  });

  it('mode 5 rotation moves the alpha into a colour channel', () => {
    const block = new BlockWriter()
      .mode(5)
      .write(2, 2)
      .fields([127, 0], 7)
      .fields([0, 127], 7)
      .fields([64, 1], 7)
      .fields([200, 100], 8)
      .indices(Array<number>(16).fill(0), 2, [0])
      .indices(Array<number>(16).fill(0), 2, [0])
      .done();

    // Weight 0 gives (255, 0, 129, 200); rotation 2 swaps green and alpha.
    expect(pixel(decode(block), 0)).toEqual([255, 200, 129, 0]);
  });

  it('mode 6: one subset, 7-bit RGBA with a p-bit each, 4-bit indices', () => {
    const block = new BlockWriter()
      .mode(6)
      .fields([64, 127], 7) // R: e0, e1
      .fields([0, 127], 7)
      .fields([32, 0], 7)
      .fields([127, 0], 7)
      .fields([1, 0], 1) // p-bits
      .indices(Array.from({ length: 16 }, (_, i) => i), 4, [0])
      .done();
    const rgba = decode(block);

    // e0 = (64 -> 129, 0 -> 1, 32 -> 65, 127 -> 255), e1 = (254, 254, 0, 0); pixel i takes weight 4-bit table[i].
    expect(pixel(rgba, 0)).toEqual([129, 1, 65, 255]);
    expect(pixel(rgba, 15)).toEqual([254, 254, 0, 0]);
    // Pixel 5 at 21: R (129 * 43 + 254 * 21 + 32) >> 6 = 170, G (1 * 43 + 254 * 21 + 32) >> 6 = 84, B (65 * 43 + 32) >> 6 = 44, A (255 * 43 + 32) >> 6 = 171.
    expect(pixel(rgba, 5)).toEqual([170, 84, 44, 171]);
  });

  it('mode 7: two subsets, 5-bit RGBA with a p-bit each, 2-bit indices', () => {
    // Partition 0 is 0011 per row, anchored at pixels 0 and 15.
    const index = [0, 3, 1, 2, 1, 2, 3, 0, 2, 1, 0, 3, 3, 0, 2, 1];
    const block = new BlockWriter()
      .mode(7)
      .write(0, 6)
      .fields([0, 31, 16, 16], 5)
      .fields([0, 0, 31, 0], 5)
      .fields([31, 0, 0, 31], 5)
      .fields([31, 31, 0, 31], 5)
      .fields([0, 1, 1, 0], 1)
      .indices(index, 2, [0, 15])
      .done();
    const rgba = decode(block);

    // 5 bits plus the p-bit make 6, widened by (v << 2) | (v >> 4).
    // s0e0 = (0, 0, 251, 251), s0e1 = (255, 4, 4, 255), s1e0 = (134, 255, 4, 4), s1e1 = (130, 0, 251, 251).
    expect(pixel(rgba, 0)).toEqual([0, 0, 251, 251]);
    expect(pixel(rgba, 1)).toEqual([255, 4, 4, 255]);
    // Pixel 2 at 21: R (134 * 43 + 130 * 21 + 32) >> 6 = 133, G (255 * 43 + 32) >> 6 = 171, B and A (4 * 43 + 251 * 21 + 32) >> 6 = 85.
    expect(pixel(rgba, 2)).toEqual([133, 171, 85, 85]);
    // Pixel 3 at 43: R (134 * 21 + 130 * 43 + 32) >> 6 = 131, G (255 * 21 + 32) >> 6 = 84, B and A (4 * 21 + 251 * 43 + 32) >> 6 = 170.
    expect(pixel(rgba, 3)).toEqual([131, 84, 170, 170]);
  });

  it('leaves the pixels of a reserved block untouched', () => {
    // A zero first byte has no mode bit set: the spec reserves it and the decoder keeps what is there.
    const rgba = new Uint8Array(4 * 4 * 4).fill(0x5a);
    decodeBc7Block(new Uint8Array(16), 0, rgba, 4, 4, 0, 0);

    expect(rgba.every((v) => v === 0x5a)).toBe(true);
  });

  it('reads the block at its byte offset and writes it at its block position', () => {
    const block = new BlockWriter().mode(6).fields([127, 127], 7).fields([0, 0], 7).fields([0, 0], 7).fields([127, 127], 7).fields([1, 1], 1)
      .indices(Array<number>(16).fill(0), 4, [0]).done();
    const bytes = new Uint8Array(3 + 16);
    bytes.set(block, 3);
    const rgba = new Uint8Array(8 * 4 * 4);

    decodeBc7Block(bytes, 3, rgba, 8, 4, 1, 0);

    // Opaque red in the right 4x4 block only; weight 0 gives the first endpoint (255, 1, 1, 255).
    expect(pixel(rgba, 4)).toEqual([255, 1, 1, 255]);
    expect(pixel(rgba, 7 + 8 * 3)).toEqual([255, 1, 1, 255]);
    expect(pixel(rgba, 3)).toEqual([0, 0, 0, 0]);
  });

  it('clips the pixels of a block that hangs over the image edge', () => {
    // Red runs 0 to 254 with the pixel's own index, so a pixel written to the wrong place shows. Green and blue stay 0, alpha 254.
    const block = new BlockWriter().mode(6).fields([0, 127], 7).fields([0, 0], 7).fields([0, 0], 7).fields([127, 127], 7).fields([0, 0], 1)
      .indices(Array.from({ length: 16 }, (_, i) => i), 4, [0]).done();
    const rgba = new Uint8Array(3 * 2 * 4);

    decodeBc7Block(block, 0, rgba, 3, 2, 0, 0);

    // Pixel i has weight 0, 4, 9, 13, 17, 21, 26 for i = 0, 1, 2, 3, 4, 5, 6 and red (254 * w + 32) >> 6. The image is 3x2:
    // column 3 of each block row and everything below row 1 is cut off, not wrapped onto the next row.
    expect([...rgba]).toEqual([
      0, 0, 0, 254, 16, 0, 0, 254, 36, 0, 0, 254,
      67, 0, 0, 254, 83, 0, 0, 254, 103, 0, 0, 254,
    ]);
  });
});

describe('decodeDds BC7', () => {
  function bc7Dds(dxgi: number, width: number, height: number, blocks: Uint8Array[]): Uint8Array {
    const buf = new Uint8Array(148 + blocks.length * 16);
    const dv = new DataView(buf.buffer);
    dv.setUint32(0, 0x20534444, true);
    dv.setUint32(12, height, true);
    dv.setUint32(16, width, true);
    buf.set([0x44, 0x58, 0x31, 0x30], 84);
    dv.setUint32(128, dxgi, true);
    blocks.forEach((block, i) => buf.set(block, 148 + i * 16));

    return buf;
  }

  /** A mode 6 block of one flat colour: both endpoints equal, every index 0. */
  function flat(r: number, g: number, b: number, a: number): Uint8Array {
    return new BlockWriter().mode(6).fields([r, r], 7).fields([g, g], 7).fields([b, b], 7).fields([a, a], 7).fields([0, 0], 1)
      .indices(Array<number>(16).fill(0), 4, [0]).done();
  }

  it.each([97, 98, 99])('lays the blocks of dxgi %d out row by row', (dxgi) => {
    // 8x8 is a 2x2 grid of blocks. With p-bit 0 a 7-bit value v widens to (v << 1) | (v >> 6), so 127 -> 254 and 64 -> 128.
    const image = decodeDds(bc7Dds(dxgi, 8, 8, [flat(127, 0, 0, 127), flat(0, 127, 0, 127), flat(0, 0, 127, 127), flat(64, 64, 64, 64)]));

    expect(image.width).toBe(8);
    expect(image.height).toBe(8);
    expect(pixel(image.rgba, 0)).toEqual([254, 0, 0, 254]);
    expect(pixel(image.rgba, 4)).toEqual([0, 254, 0, 254]);
    expect(pixel(image.rgba, 4 * 8)).toEqual([0, 0, 254, 254]);
    expect(pixel(image.rgba, 7 * 8 + 7)).toEqual([128, 128, 128, 128]);
  });

  it('rejects a BC7 surface cut short', () => {
    expect(() => decodeDds(bc7Dds(98, 8, 8, [flat(0, 0, 0, 0)]))).toThrow('truncated DDS: need 212 bytes for 8x8 bc7, have 164');
  });
});
