import type { QuestReward } from '@poe2-toolkit/tree-core';
import { QUEST_REWARDS_HOW_IT_WORKS } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { CodeView } from '../inspector/JsonView';
import { questRewardsCode } from './codeSample';

/** The passives quests grant all at once, for the detail panel while nothing is picked. */
export function QuestRewards({ rewards, patch }: { rewards: readonly QuestReward[]; patch: string }) {
  return (
    <section aria-label="Quest rewards">
      <CaptionedJson caption={`questRewards · data.json's ${rewards.length} passives quests grant: the rewards on the ring around the ascendancy, and their choices`} value={rewards} />
      <p className="caption">The calls that produce them, and take what a Path of Building export lists</p>
      <CodeView code={questRewardsCode(patch)} />
      <HowItWorksBlock note={QUEST_REWARDS_HOW_IT_WORKS} />
    </section>
  );
}
