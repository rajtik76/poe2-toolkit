import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';
import type { BuildAllocation, QuestPassive, QuestReward, TreeData } from '@poe2-toolkit/tree-core';
import type { PlacedQuestReward } from '@poe2-toolkit/tree-scene';
import { QUEST_REWARDS_HOW_IT_WORKS } from '../docs/howItWorks';
import { ImageStrip } from '../inspector/ImageStrip';
import type { StripImage } from '../inspector/ImageStrip';
import { DetailHead, STAGE_TABS, StageTabs } from '../inspector/StagePanel';
import { StatBlock } from '../inspector/StatBlock';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { questRewardCode } from './codeSample';
import type { TooltipKit } from './HoverTooltip';

/** One quest reward at each stage it passes through. */
export interface QuestRewardStages {
  /** The export's entries: the reward and its choices. */
  exported: readonly QuestReward[];
  core: QuestPassive;
  placed: PlacedQuestReward | undefined;
}

export interface QuestRewardDetailProps {
  stages: QuestRewardStages;
  sprites: readonly StripImage[];
  patch: string;
  data: TreeData;
  allocation: BuildAllocation;
  tooltips: TooltipKit | null;
  /** The reward or one of its choices, by skill id: what tree-core's `toggleQuestReward` is called with. */
  onToggle: (skill: number) => void;
  onHide: () => void;
}

/** The picked quest reward: its tooltip, whether the build has it and with which choice, then its stages. */
export function QuestRewardDetail({ stages: { exported, core, placed }, sprites, patch, data, allocation, tooltips, onToggle, onHide }: QuestRewardDetailProps) {
  const { skill, reward, choices, taken, picked } = core;
  const shown = picked ?? reward;
  // The one a build has: the reward without a choice, else the picked one.
  const current = picked?.skill ?? (taken ? skill : undefined);
  const options = choices.length === 0 ? [{ value: String(skill), label: 'taken' }] : choices.map((choice, index) => ({ value: String(choice.skill), label: `${index + 1} · ${choice.name}` }));

  return (
    <>
      <DetailHead badges={['questReward', String(skill)]} title={shown.name} onHide={onHide}>
        {tooltips === null ? (
          <StatBlock label="Stats · game text" stats={shown.stats} />
        ) : (
          <div className="panel-tooltip">
            <TooltipView tooltip={buildTooltip({ kind: 'questReward', id: skill, tree: data, allocation }, tooltips.data)} data={tooltips.data} artUrl={tooltips.artUrl} />
          </div>
        )}
        <div className="socket-jewel">
          <Field label="In the build">
            {(id) => (
              <Select
                value={current === undefined ? '' : String(current)}
                options={[{ value: '', label: 'not taken' }, ...options]}
                onChange={(value) => onToggle(value === '' ? skill : Number(value))}
                labelledBy={id}
              />
            )}
          </Field>
        </div>
      </DetailHead>
      <StageTabs
        tabs={STAGE_TABS}
        stages={{
          extractor: {
            caption: "QuestReward[] · tree-extractor's data.json: the reward, then its choices",
            value: exported,
            extra: sprites.length > 0 && (
              <ImageStrip caption="assets/quest-rewards · the sprites tree-extractor packed, under the keys tree-react draws the reward by" images={sprites} />
            ),
          },
          core: { caption: 'QuestPassive · the reward as the build has it, from questPassives', value: core },
          scene: { caption: 'PlacedQuestReward · placed and sized by buildScene, from scene.questRewards', value: placed },
          code: questRewardCode(skill, patch, allocation),
          docs: [QUEST_REWARDS_HOW_IT_WORKS],
        }}
      />
    </>
  );
}
