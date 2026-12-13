import type { BuildAllocation, PlacedEffect, PlacedNode, TreeNode } from '@poe2-toolkit/tree-core';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { CodeView, JsonView } from '../inspector/JsonView';
import { TOOLKIT_REPO } from '../shell/links';
import { Badge } from '../ui/Badge';
import { Label } from '../ui/Label';
import { HideButton } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { TitleBlock } from '../ui/TitleBlock';
import { codeSample } from './codeSample';

/** One node at each stage it passes through. */
export interface NodeStages {
  skill: number;
  exported: GggTreeJson['nodes'][string] | undefined;
  core: TreeNode | undefined;
  placed: PlacedNode | undefined;
  /** The background pattern behind a mastery or a notable, when the node has one. */
  effect: PlacedEffect | undefined;
  shown: TreeNode | undefined;
}

const TABS = [
  { key: 'extractor', number: '01', label: 'Extractor' },
  { key: 'core', number: '02', label: 'Core' },
  { key: 'scene', number: '03', label: 'Scene' },
  { key: 'code', number: '04', label: 'Code' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

const CAPTIONS: Record<TabKey, string> = {
  extractor: "ExportNode · tree-extractor's data.json",
  core: 'TreeNode · after normalizeGggTree',
  scene: 'PlacedNode · placed and sized by buildScene',
  code: 'The calls that produce each stage',
};

export interface NodePanelProps {
  stages: NodeStages | null;
  patch: string;
  allocation: BuildAllocation;
  onHide: () => void;
}

/** The node's stat lines as the game words them, set apart so they read as game text, not as the explorer's. */
function StatBlock({ stats }: { stats: readonly string[] }) {
  if (stats.length === 0) {
    return null;
  }

  return (
    <div className="stat-block">
      <Label>Stats · game text</Label>
      <ul>
        {stats.map((stat, i) => (
          <li key={i}>{stat}</li>
        ))}
      </ul>
    </div>
  );
}

function Head({
  badges,
  title,
  onHide,
  children,
}: {
  badges: readonly string[];
  title: string;
  onHide: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="detail-head">
      <div className="detail-title">
        <div className="badges">
          {badges.map((badge) => (
            <Badge key={badge}>{badge}</Badge>
          ))}
        </div>
        <h2>{title}</h2>
        {children}
      </div>
      <HideButton side="right" label="detail panel" onClick={onHide} />
    </div>
  );
}

export function NodePanel({ stages, patch, allocation, onHide }: NodePanelProps) {
  const [tab, setTab] = useState<TabKey>('extractor');
  let body: ReactNode;

  if (stages === null) {
    body = <Head badges={['No selection']} title="No node picked" onHide={onHide}><p>Pick a node in the tree or the list.</p></Head>;
  } else if (stages.exported === undefined && stages.core === undefined) {
    body = <Head badges={[String(stages.skill)]} title={`No node ${stages.skill}`} onHide={onHide}><p>This tree has no node with that id.</p></Head>;
  } else {
    const value = { extractor: stages.exported, core: stages.core, scene: stages.placed };

    body = (
      <>
        <Head
          badges={[stages.placed?.kind ?? 'not in the scene', String(stages.skill)]}
          title={stages.shown?.name ?? `Node ${stages.skill}`}
          onHide={onHide}
        >
          <StatBlock stats={stages.shown?.stats ?? []} />
        </Head>
        <Tabs tabs={TABS} active={tab} onChange={setTab}>
          <p className="caption">{CAPTIONS[tab]}</p>
          {tab === 'code' ? (
            <CodeView code={codeSample(stages.skill, patch, allocation, stages.effect !== undefined)} />
          ) : (
            <JsonView value={value[tab]} />
          )}
          {tab === 'scene' && stages.effect !== undefined && (
            <>
              <p className="caption">
                PlacedEffect · the background pattern, from scene.masteryEffects. It lights up (active) once any node
                connected to this one is allocated.
              </p>
              <JsonView value={stages.effect} />
            </>
          )}
        </Tabs>
      </>
    );
  }

  return (
    <div className="detail">
      <div className="detail-body">{body}</div>
      <TitleBlock
        entries={[
          { term: 'Project', value: 'poe2-toolkit', href: TOOLKIT_REPO },
          { term: 'Drawing', value: 'explorer / tree' },
          { term: 'Source', value: 'GGPK patch CDN' },
          { term: 'Rev', value: patch },
        ]}
      />
    </div>
  );
}
