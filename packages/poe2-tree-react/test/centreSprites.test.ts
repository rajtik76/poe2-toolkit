import { describe, expect, it } from 'vitest';
import { centreSprites } from '../src/centreSprites.js';

describe('centreSprites', () => {
  it('maps each hub image to its served address, whole', () => {
    const sprites = centreSprites(
      { portrait: 'ascendancy-lich', ringStatic: 'ring-static', ringActive: 'ring-active' },
      (name) => `/data/tree/centre/${name}.png`,
    );

    expect(sprites).toEqual({
      portrait: { url: '/data/tree/centre/ascendancy-lich.png' },
      ringStatic: { url: '/data/tree/centre/ring-static.png' },
      ringActive: { url: '/data/tree/centre/ring-active.png' },
    });
  });
});
