import type { QuestReward } from '@poe2-toolkit/tree-core';
import { QUEST_REWARDS_HOW_IT_WORKS } from '../docs/howItWorks';
import { HowItWorksBlock } from '../docs/HowItWorksBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { CodeView } from '../inspector/JsonView';
import { questRewardsCode } from './codeSample';

/** The passives quests grant, for the detail panel while no node is picked: nothing in the tree can be picked to show them. */
export function QuestRewards({ rewards, patch }: { rewards: readonly QuestReward[]; patch: string }) {
  return (
    <section aria-label="Quest rewards">
      <CaptionedJson caption={`questRewards · data.json's ${rewards.length} passives quests grant, which are not on the tree`} value={rewards} />
      <p className="caption">The calls that produce them, and tell them from an export's nodes</p>
      <CodeView code={questRewardsCode(patch)} />
      <HowItWorksBlock note={QUEST_REWARDS_HOW_IT_WORKS} />
    </section>
  );
}
