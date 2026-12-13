import { describe, expect, it } from 'vitest';
import { spriteManifest } from '../src/index.js';

describe('spriteManifest', () => {
  it('flattens every atlas frame map and tags each frame with its atlas', () => {
    const manifest = spriteManifest({
      skills: { frames: { 'normalActive:Art/a.png': { frame: { x: 1, y: 2, w: 3, h: 4 } } } },
      frame: { frames: { PSSkillFrame: { frame: { x: 5, y: 6, w: 7, h: 8 } } } },
    });

    expect(manifest).toEqual({
      frames: {
        'normalActive:Art/a.png': { atlas: 'skills', x: 1, y: 2, w: 3, h: 4 },
        PSSkillFrame: { atlas: 'frame', x: 5, y: 6, w: 7, h: 8 },
      },
    });
  });

  it('keeps the last atlas for a key found in several', () => {
    const manifest = spriteManifest({
      a: { frames: { k: { frame: { x: 0, y: 0, w: 1, h: 1 } } } },
      b: { frames: { k: { frame: { x: 9, y: 9, w: 1, h: 1 } } } },
    });

    expect(manifest.frames.k).toEqual({ atlas: 'b', x: 9, y: 9, w: 1, h: 1 });
  });

  it('returns an empty manifest for no atlases', () => {
    expect(spriteManifest({})).toEqual({ frames: {} });
  });
});
