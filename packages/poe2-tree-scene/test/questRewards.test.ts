import type { BuildAllocation, TreeData } from '@poe2-toolkit/tree-core';
import { describe, expect, it } from 'vitest';
import { buildScene, nodeAt, nodeBounds, project, questRewardAt } from '../src/index.js';
import type { Viewport } from '../src/index.js';

/** The Flame Core; Venom Draught, whose first choice has an icon of its own and whose second has the reward's. */
const data: TreeData = {
  version: '1_0',
  constants: { centreInnerRadius: 130 },
  groups: {},
  nodes: {},
  classes: [],
  jewelSlots: [],
  questRewards: [
    { skill: 49, name: 'The Flame Core', stats: ['+10% to Fire Resistance'], x: 800, y: 1400, icon: 'Art/A3FlameCore' },
    { skill: 40, name: 'Venom Draught', stats: [], x: 1000, y: 1250, icon: 'Art/A3Potion' },
    { skill: 41, name: 'of Stone', stats: ['A'], choiceOf: 40, icon: 'Art/A3PotionRed' },
    { skill: 42, name: 'of the Veil', stats: ['B'], choiceOf: 40, icon: 'Art/A3Potion' },
  ],
  bounds: { minX: -10, minY: -10, maxX: 10, maxY: 10 },
};
const rewards = (allocation?: BuildAllocation) => buildScene(data, allocation ? { allocation } : {}).questRewards;

describe('buildScene, quest rewards', () => {
  it('places every reward, taken or not, in the sizes of the game', () => {
    const sizes = { iconSize: 120, frameSize: 180, radius: 90, numberSize: 100 };

    expect(rewards()).toEqual([
      { skill: 49, x: 800, y: 1400, icon: 'Art/A3FlameCore', taken: false, hasChoices: false, ...sizes },
      { skill: 40, x: 1000, y: 1250, icon: 'Art/A3Potion', taken: false, hasChoices: true, ...sizes },
    ]);
    expect(rewards({ allocated: [49] }).map(({ taken }) => taken)).toEqual([true, false]);
  });

  it("draws the picked choice's icon, or its number where the icon is the reward's", () => {
    expect(rewards({ allocated: [40], variantChoices: { 40: 41 } })[1]).toMatchObject({ skill: 40, icon: 'Art/A3PotionRed', taken: true, picked: 41 });
    expect(rewards({ allocated: [40], variantChoices: { 40: 41 } })[1]).not.toHaveProperty('number');
    expect(rewards({ allocated: [40], variantChoices: { 40: 42 } })[1]).toMatchObject({ skill: 40, icon: 'Art/A3Potion', taken: true, picked: 42, number: 2 });
    expect(rewards({ allocated: [40] })[1]).not.toHaveProperty('picked');
  });

  it('leaves the nodes and the bounds as they were', () => {
    const scene = buildScene(data);

    expect(scene.nodes).toEqual([]);
    expect([scene.bounds, scene.mainBounds]).toEqual([data.bounds, data.bounds]);
  });

  it('places none in tree data without them, or from before their places', () => {
    expect(buildScene({ ...data, questRewards: [{ skill: 49, name: 'The Flame Core', stats: [] }] }).questRewards).toEqual([]);
    const older = { ...data };
    delete older.questRewards;

    expect(buildScene(older).questRewards).toEqual([]);
  });
});

describe('a view of the quest rewards', () => {
  const scene = buildScene(data);
  const viewport: Viewport = { tx: 0, ty: 0, scale: 0.5 };

  it('projects the ones in view', () => {
    expect(project(scene, viewport, { width: 600, height: 600 }).questRewards).toEqual([
      { ...scene.questRewards[1], x: 500, y: 625, iconSize: 60, frameSize: 90, radius: 45, numberSize: 50 },
    ]);
    // Too small to see.
    expect(project(scene, { ...viewport, scale: 0.004 }, { width: 600, height: 600 }).questRewards).toEqual([]);
  });

  it('finds the one at a point, which is no node', () => {
    expect(questRewardAt(scene, viewport, 500, 625)).toBe(40);
    expect(questRewardAt(scene, viewport, 500, 669)).toBe(40);
    expect(questRewardAt(scene, viewport, 500, 671)).toBeNull();
    expect(nodeAt(scene, viewport, 500, 625)).toBeNull();
  });

  it('frames one by its id', () => {
    expect(nodeBounds(scene, [40], { padding: 10 })).toEqual({ minX: 900, minY: 1150, maxX: 1100, maxY: 1350 });
  });
});
