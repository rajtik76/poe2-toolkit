/** The passives quests grant ({@link TreeData.questRewards}) as a build has them: which are taken, and with which choice. */

import type { BuildAllocation, QuestPassive, QuestReward, TreeData } from '../types.js';

type QuestAllocation = Pick<BuildAllocation, 'allocated' | 'variantChoices'>;

/**
 * Every reward of the ring around the ascendancy, the ones the build has not taken included, in the data's order. One is
 * taken when the build lists it, or one of its choices, as allocated. None in data without quest rewards.
 */
export function questPassives(data: TreeData, allocation?: QuestAllocation): QuestPassive[] {
  const listed = new Set(allocation?.allocated);
  const rewards = data.questRewards ?? [];

  return rewards.filter(({ choiceOf }) => choiceOf === undefined).map((reward) => {
    const choices = rewards.filter(({ choiceOf }) => choiceOf === reward.skill);
    const itself = choices.find(({ skill }) => listed.has(skill));
    const taken = listed.has(reward.skill) || itself !== undefined;
    const pick = allocation?.variantChoices?.[reward.skill];
    const picked = taken ? choices.find(({ skill }) => skill === pick) ?? itself : undefined;

    return { skill: reward.skill, reward, choices, taken, ...(picked ? { picked } : {}) };
  });
}

/**
 * `allocation` after a click on a quest reward. The id of a reward takes it, or gives it back with its pick. The id of a
 * choice takes its reward with that pick, changes the pick to it, or gives the reward back when it was the pick already.
 * No path leads to a reward and it costs no point, so nothing else changes. Any other id returns `allocation` itself.
 */
export function toggleQuestReward<T extends QuestAllocation>(data: TreeData, allocation: T, skill: number): T {
  const passive = questPassives(data, allocation).find(({ reward, choices }) => reward.skill === skill || choices.some((choice) => choice.skill === skill));

  if (!passive) {
    return allocation;
  }

  const { reward, choices, taken, picked } = passive;
  const own = new Set([reward.skill, ...choices.map((choice) => choice.skill)]);
  const isChoice = skill !== reward.skill;
  const givesBack = isChoice ? picked?.skill === skill : taken;
  const others = allocation.allocated.filter((id) => !own.has(id));
  const picks = Object.fromEntries(Object.entries(allocation.variantChoices ?? {}).filter(([id]) => Number(id) !== reward.skill));

  if (isChoice && !givesBack) {
    picks[reward.skill] = skill;
  }

  return {
    ...allocation,
    allocated: givesBack ? others : [...others, reward.skill],
    ...(allocation.variantChoices || isChoice ? { variantChoices: picks } : {}),
  };
}

/**
 * The rewards whose name or a line passes `matches`, by skill id: a reward's own, and those of its choices, which its
 * tooltip shows too. Beside {@link searchNodes}, whose hits are nodes alone; a view takes the ids of both to highlight.
 */
export function searchQuestRewards(data: TreeData, matches: (text: string) => boolean): Set<number> {
  const hits = questPassives(data).filter(({ reward, choices }) =>
    [reward, ...choices].some(({ name, stats }) => [name, ...stats].some(matches)));

  return new Set(hits.map(({ skill }) => skill));
}

/** The rewards a build has, a picked choice in place of its reward: what gives it the stats. */
export function takenRewards(data: TreeData, allocation: QuestAllocation): QuestReward[] {
  return questPassives(data, allocation).filter(({ taken }) => taken).map(({ reward, picked }) => picked ?? reward);
}
