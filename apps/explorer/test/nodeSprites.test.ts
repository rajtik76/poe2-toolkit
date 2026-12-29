import type { PlacedEffect, PlacedNode, PlacedQuestReward } from '@poe2-toolkit/tree-scene';
import { describe, expect, it } from 'vitest';
import { nodeSprites, questRewardSprites } from '../src/tree/nodeSprites';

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

describe('questRewardSprites', () => {
  const reward: PlacedQuestReward = { skill: 40, x: 0, y: 0, icon: 'Art/Potion', iconSize: 120, frameSize: 180, radius: 90, taken: false, hasChoices: true, numberSize: 100 };
  const keys = ['QuestRewardChoiceFrameAllocated', 'questRewardActive:Art/Potion', 'questRewardNumber:2', 'QuestRewardChoiceFrameUnallocated', 'questRewardInactive:Art/Potion'];
  const quests = { manifest: { frames: Object.fromEntries(keys.map((key, x) => [key, frame('quest-rewards', x)])) }, atlases: {} };

  it('cuts the sprites of its state: the frame, the icon and the number of its pick', () => {
    expect(questRewardSprites({ ...reward, taken: true, picked: 42, number: 2 }, quests, url).map(({ name }) => name)).toEqual(keys.slice(0, 3));
    expect(questRewardSprites(reward, quests, url).map(({ name }) => name)).toEqual(keys.slice(3));
  });
});
