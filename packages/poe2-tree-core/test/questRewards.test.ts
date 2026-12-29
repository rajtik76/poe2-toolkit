import { describe, expect, it } from 'vitest';
import { questPassives, searchQuestRewards, toggleQuestReward } from '../src/index.js';
import type { BuildAllocation, TreeData } from '../src/index.js';

/** Head of the Winter Wolf, and Venom Draught with two of its choices. */
const data = {
  nodes: {},
  questRewards: [
    { skill: 40, name: 'Venom Draught', stats: [] },
    { skill: 41, name: 'Venom Draught of Stone', stats: ['25% increased Stun Threshold'], choiceOf: 40 },
    { skill: 34, name: 'Head of the Winter Wolf', stats: ['+10% to Cold Resistance'] },
    { skill: 42, name: 'Venom Draught of the Veil', stats: ['30% increased Elemental Ailment Threshold'], choiceOf: 40 },
  ],
} as unknown as TreeData;
const [draught, stone, wolf, veil] = data.questRewards!;

describe('questPassives', () => {
  it('lists every reward with its choices in their order, none taken without an allocation', () => {
    expect(questPassives(data)).toEqual([
      { skill: 40, reward: draught, choices: [stone, veil], taken: false },
      { skill: 34, reward: wolf, choices: [], taken: false },
    ]);
  });

  it('takes a reward the build lists, with its pick', () => {
    const state = (allocated: number[], variantChoices?: Record<number, number>) =>
      questPassives(data, { allocated, ...(variantChoices && { variantChoices }) }).map(({ taken, picked }) => [taken, picked?.skill]);

    expect(state([34])).toEqual([[false, undefined], [true, undefined]]);
    expect(state([40], { 40: 42 })).toEqual([[true, 42], [false, undefined]]);
    // No pick known, and one that is no choice of it.
    expect(state([40])).toEqual([[true, undefined], [false, undefined]]);
    expect(state([40], { 40: 99 })).toEqual([[true, undefined], [false, undefined]]);
    // A choice listed itself; the pick wins over it.
    expect(state([41])).toEqual([[true, 41], [false, undefined]]);
    expect(state([40, 41], { 40: 42 })).toEqual([[true, 42], [false, undefined]]);
    // A pick left behind on a reward not taken.
    expect(state([], { 40: 42 })).toEqual([[false, undefined], [false, undefined]]);
  });

  it('gives none for a tree without quest rewards', () => {
    expect(questPassives({ nodes: {} } as unknown as TreeData, { allocated: [40] })).toEqual([]);
  });
});

describe('toggleQuestReward', () => {
  const build: BuildAllocation = { classId: 1, allocated: [7], variantChoices: { 5: 50 } };

  it('takes a reward and gives it back, the rest of the build as it was', () => {
    const taken = toggleQuestReward(data, build, 34);

    expect(taken).toEqual({ classId: 1, allocated: [7, 34], variantChoices: { 5: 50 } });
    expect(toggleQuestReward(data, taken, 34)).toEqual(build);
    expect(toggleQuestReward(data, { allocated: [] }, 34)).toEqual({ allocated: [34] });
  });

  it('takes a reward with the choice clicked, changes the choice, and gives the reward back on the same one', () => {
    const stoned = toggleQuestReward(data, build, 41);
    const veiled = toggleQuestReward(data, stoned, 42);

    expect(stoned).toEqual({ classId: 1, allocated: [7, 40], variantChoices: { 5: 50, 40: 41 } });
    expect(veiled).toEqual({ classId: 1, allocated: [7, 40], variantChoices: { 5: 50, 40: 42 } });
    expect(toggleQuestReward(data, veiled, 42)).toEqual(build);
    expect(toggleQuestReward(data, veiled, 40)).toEqual(build);
    expect(toggleQuestReward(data, { allocated: [] }, 41)).toEqual({ allocated: [40], variantChoices: { 40: 41 } });
  });

  it('writes a choice listed itself as its reward with the pick', () => {
    expect(toggleQuestReward(data, { allocated: [41] }, 42)).toEqual({ allocated: [40], variantChoices: { 40: 42 } });
    expect(toggleQuestReward(data, { allocated: [40, 41] }, 41)).toEqual({ allocated: [], variantChoices: {} });
  });

  it('leaves the build alone for any other id', () => {
    expect(toggleQuestReward(data, build, 7)).toBe(build);
  });
});

describe('searchQuestRewards', () => {
  it('finds a reward by its name, its line, or the name or line of a choice', () => {
    const find = (needle: string): number[] => [...searchQuestRewards(data, (text) => text.toLowerCase().includes(needle))];

    expect(find('wolf')).toEqual([34]);
    expect(find('cold resistance')).toEqual([34]);
    expect(find('stun')).toEqual([40]);
    expect(find('of the')).toEqual([40, 34]);
    expect(find('nothing')).toEqual([]);
  });
});
