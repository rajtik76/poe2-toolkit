import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';
import { classifyNode } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, NodeOption, QuestReward, TreeData, TreeNode } from '@poe2-toolkit/tree-core';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import type { PlacedConnection, PlacedEffect, PlacedJewelRadius, PlacedNode } from '@poe2-toolkit/tree-scene';
import type { ReactNode } from 'react';
import { CONNECTIONS_HOW_IT_WORKS, nodeHowItWorks } from '../docs/howItWorks';
import { TREE_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import type { StripImage } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, STAGE_TABS, StageTabs } from '../inspector/StagePanel';
import { StatBlock } from '../inspector/StatBlock';
import { nodeTooltipHref } from '../tooltips/urlState';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { codeSample } from './codeSample';
import type { TooltipKit } from './HoverTooltip';
import { QuestRewardDetail } from './QuestRewardDetail';
import type { QuestRewardStages } from './QuestRewardDetail';
import { QuestRewards } from './QuestRewards';
import { TreeStats } from './TreeStats';

/** One node at each stage it passes through. */
export interface NodeStages {
  skill: number;
  exported: GggTreeJson['nodes'][string] | undefined;
  core: TreeNode | undefined;
  placed: PlacedNode | undefined;
  /** The background pattern behind a mastery or a notable, when the node has one. */
  effect: PlacedEffect | undefined;
  /** The node's entries in the export's arc table: the edges that bow. */
  edges: readonly unknown[];
  /** The node's edges as the scene places them. */
  connections: readonly PlacedConnection[];
  shown: TreeNode | undefined;
  /** An attribute node's options, the ones a passive of the picked ascendancy opens among them; empty for any other node. */
  attributes: readonly NodeOption[];
  /** A jewel socket's own: the export's sizes and art of the circles, and the circle of the jewel in it. */
  socket: { radii: GggTreeJson['jewelRadii']; placed: PlacedJewelRadius | undefined; /** The sample jewels it takes, by label. */ takes: readonly string[] } | null;
}

export interface NodePanelProps {
  stages: NodeStages | null;
  /** The node's sprites, cut from the atlases; none while they load or when the node draws none. */
  sprites: readonly StripImage[];
  patch: string;
  data: TreeData;
  allocation: BuildAllocation;
  /** The tooltip data; without it the panel lists the stat lines as plain text. */
  tooltips: TooltipKit | null;
  /** The sample jewel in the picked socket, by its label; empty for none. */
  jewel: string;
  onJewel: (label: string) => void;
  /** The option tried on the picked attribute node, by its skill id. */
  attribute: number | null;
  onAttribute: (option: number | null) => void;
  /** The picked quest reward, in place of a node. */
  questReward: QuestRewardStages | null;
  onQuestReward: (skill: number) => void;
  /** The passives quests grant, shown while nothing is picked; absent in data older than them. */
  questRewards: readonly QuestReward[] | undefined;
  /** The notables Undying Hate puts in place of the tree's, undefined in data from before them. */
  jewelPassives: TreeData['jewelPassives'];
  onHide: () => void;
}

export function NodePanel({ stages, sprites, patch, data, allocation, tooltips, jewel, onJewel, attribute, onAttribute, questReward, onQuestReward, questRewards, jewelPassives, onHide }: NodePanelProps) {
  let body: ReactNode;

  if (questReward !== null) {
    body = <QuestRewardDetail stages={questReward} sprites={sprites} patch={patch} data={data} allocation={allocation} tooltips={tooltips} onToggle={onQuestReward} onHide={onHide} />;
  } else if (stages === null) {
    body = (
      <>
        <DetailHead badges={['No selection']} title="No node picked" onHide={onHide}>
          <p>Pick a node in the tree or the list.</p>
        </DetailHead>
        <ToolkitIntroBlock intro={TREE_INTRO} />
        <TreeStats data={data} allocation={allocation} patch={patch} />
        {questRewards !== undefined && <QuestRewards rewards={questRewards} patch={patch} />}
        {jewelPassives !== undefined && (
          <CaptionedJson caption={`jewelPassives · data.json's ${Object.keys(jewelPassives).length} notables Undying Hate puts in place of the tree's, by skill id`} value={jewelPassives} />
        )}
      </>
    );
  } else if (stages.exported === undefined && stages.core === undefined) {
    body = (
      <DetailHead badges={[String(stages.skill)]} title={`No node ${stages.skill}`} onHide={onHide}>
        <p>This tree has no node with that id.</p>
      </DetailHead>
    );
  } else {
    // The build with the picked node taken, so its own stats are among what the tree gives.
    const withNode = { ...allocation, allocated: [...new Set([...allocation.allocated, stages.skill])] };
    const kind = stages.placed?.kind ?? (stages.core && classifyNode(stages.core));

    body = (
      <>
        <DetailHead
          badges={[stages.placed?.kind ?? 'not in the scene', String(stages.skill)]}
          title={stages.shown?.name ?? `Node ${stages.skill}`}
          onHide={onHide}
        >
          {tooltips !== null && stages.shown !== undefined ? (
            <div className="panel-tooltip">
              <TooltipView tooltip={buildTooltip({ kind: 'node', id: stages.skill, tree: data, allocation }, tooltips.data)} data={tooltips.data} artUrl={tooltips.artUrl} />
              <a className="panel-tooltip-link" href={nodeTooltipHref(stages.skill)}>
                Open in Tooltips
              </a>
            </div>
          ) : (
            <StatBlock label="Stats · game text" stats={stages.shown?.stats ?? []} />
          )}
          {stages.attributes.length > 0 && (
            <div className="socket-jewel">
              <Field label="In the build">
                {(id) => (
                  <Select
                    value={stages.attributes.some((option) => option.id === attribute) ? String(attribute) : ''}
                    options={[{ value: '', label: 'not picked' }, ...stages.attributes.map((option) => ({ value: String(option.id), label: option.name }))]}
                    onChange={(value) => onAttribute(value === '' ? null : Number(value))}
                    labelledBy={id}
                  />
                )}
              </Field>
            </div>
          )}
          {stages.socket !== null && (
            <div className="socket-jewel">
              <Field label="Jewel in the socket">
                {(id) => (
                  <Select
                    value={stages.socket!.takes.includes(jewel) ? jewel : ''}
                    options={[{ value: '', label: 'none' }, ...stages.socket!.takes.map((label) => ({ value: label, label }))]}
                    onChange={onJewel}
                    labelledBy={id}
                  />
                )}
              </Field>
            </div>
          )}
        </DetailHead>
        <StageTabs
          tabs={STAGE_TABS}
          stages={{
            extractor: {
              caption: "ExportNode · tree-extractor's data.json",
              value: stages.exported,
              extra: (
                <>
                  <CaptionedJson
                    caption="edges[] · data.json's arc table: this node's edges that bow; the others, from out and in, are straight"
                    value={stages.edges}
                  />
                  {stages.socket !== null && (
                    <CaptionedJson
                      caption="jewelRadii · data.json's sizes of the jewels' circles in tree coordinates, the bases that have one, and the art"
                      value={stages.socket.radii}
                    />
                  )}
                  {sprites.length > 0 && (
                    <ImageStrip
                      caption="assets/ · the sprites tree-extractor packed, under the keys tree-react draws the node by"
                      images={sprites}
                    />
                  )}
                </>
              ),
            },
            core: { caption: 'TreeNode · after normalizeGggTree', value: stages.core, extra: <TreeStats data={data} allocation={withNode} patch={patch} /> },
            scene: {
              caption: 'PlacedNode · placed and sized by buildScene',
              value: stages.placed,
              extra: (
                <>
                  {stages.effect !== undefined && (
                    <CaptionedJson
                      caption="PlacedEffect · the background pattern, from scene.masteryEffects. It lights up (active) once any node connected to this one is allocated."
                      value={stages.effect}
                    />
                  )}
                  {stages.socket?.placed !== undefined && (
                    <CaptionedJson
                      caption="PlacedJewelRadius · the jewel's circle, from scene.jewelRadii, with the nodes inside. tree-react rings them while the socket is hovered or, as here, passed as activeJewel."
                      value={stages.socket.placed}
                    />
                  )}
                  <CaptionedJson
                    caption="PlacedConnection[] · scene.connections: this node's edges, each a line or an arc"
                    value={stages.connections}
                  />
                </>
              ),
            },
            code: codeSample(stages.skill, patch, allocation, stages.effect !== undefined, stages.attributes.length > 0),
            // A node the scene does not draw (a class start) still has a kind, from its core data.
            docs: kind === undefined ? [] : [nodeHowItWorks(kind), CONNECTIONS_HOW_IT_WORKS],
          }}
        />
      </>
    );
  }

  return (
    <DetailPanel drawing="tree" patch={patch}>
      {body}
    </DetailPanel>
  );
}
