/** Places the quests' passives on the ring around the ascendancy, with what the game draws each by. */

import { questPassives } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, TreeData } from '@poe2-toolkit/tree-core';

import type { PlacedQuestReward } from '../types.js';

/**
 * World diameters of a reward's frame, icon and number. The data has none: they are measured on screenshots of the game
 * (1.0.1.2.2). The frame and the number are as large as their sprites, the icon three quarters of its.
 */
const FRAME_SIZE = 180;
const ICON_SIZE = 120;
const NUMBER_SIZE = 100;

export function placeQuestRewards(data: TreeData, allocation: BuildAllocation | undefined): PlacedQuestReward[] {
  return questPassives(data, allocation).flatMap(({ skill, reward, choices, taken, picked }) => {
    // Tree data from before the places and icons.
    if (reward.x === undefined || reward.y === undefined || reward.icon === undefined) {
      return [];
    }

    return [{
      skill,
      x: reward.x,
      y: reward.y,
      icon: picked?.icon ?? reward.icon,
      iconSize: ICON_SIZE,
      frameSize: FRAME_SIZE,
      radius: FRAME_SIZE / 2,
      taken,
      hasChoices: choices.length > 0,
      ...(picked ? { picked: picked.skill } : {}),
      ...(picked && picked.icon === reward.icon ? { number: choices.indexOf(picked) + 1 } : {}),
      numberSize: NUMBER_SIZE,
    }];
  });
}
