import type { PlacedEffect, PlacedNode } from '@poe2-toolkit/tree-scene';
import { describe, expect, it } from 'vitest';
import { nodeSprites } from '../src/tree/nodeSprites';

const url = (atlas: string) => `/d/assets/${atlas}.png`;

function node(over: Partial<PlacedNode>): PlacedNode {
  return { skill: 1, x: 0, y: 0, kind: 'notable', icon: 'Art/a.dds', iconSize: 40, frameSize: 60, radius: 30, allocated: false, ...over };
}

const frame = (atlas: string, x: number) => ({ atlas, x, y: 0, w: 10, h: 10 });
const resources = {
  manifest: {
    frames: {
      'notableActive:Art/a.dds': frame('skills', 1),
      NotableFrameUnallocated: frame('frame', 2),
      NotableFrameAllocated: frame('frame', 3),
      'masteryEffectActive:Art/p.png': frame('mastery-effect-active', 4),
    },
  },
  atlases: { skills: { width: 512, height: 256 } as unknown as CanvasImageSource },
};

describe('nodeSprites', () => {
  it('cuts the icon, both frames and the pattern from their atlases, in that order', () => {
    const effect = { skill: 1, x: 0, y: 0, size: 100, patternKey: 'Art/p.png', active: false } as PlacedEffect;
    const sprites = nodeSprites(node({}), effect, resources, url);

    expect(sprites.map((sprite) => sprite.name)).toEqual([
      'notableActive:Art/a.dds',
      'NotableFrameUnallocated',
      'NotableFrameAllocated',
      'masteryEffectActive:Art/p.png',
    ]);
    expect(sprites[0]).toEqual({ name: 'notableActive:Art/a.dds', src: '/d/assets/skills.png', crop: { x: 1, y: 0, w: 10, h: 10, width: 512, height: 256 } });
    // An atlas whose image carries no size yet (still loading) cuts at size 0 rather than failing.
    expect(sprites[1]?.crop).toMatchObject({ width: 0, height: 0 });
  });

  it('leaves out what a node does not draw and keys the atlases lack', () => {
    expect(nodeSprites(node({ kind: 'mastery' }), undefined, resources, url)).toEqual([]);
    expect(nodeSprites(node({ kind: 'keystone' }), undefined, resources, url)).toEqual([]);
  });
});
