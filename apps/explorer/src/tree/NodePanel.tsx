import { classifyNode } from '@poe2-toolkit/tree-core';
import type { BuildAllocation, PlacedEffect, PlacedNode, TreeNode } from '@poe2-toolkit/tree-core';
import type { GggTreeJson } from '@poe2-toolkit/tree-core/ggg';
import type { ReactNode } from 'react';
import { nodeHowItWorks } from '../docs/howItWorks';
import { ImageStrip } from '../inspector/ImageStrip';
import type { StripImage } from '../inspector/ImageStrip';
import { JsonView } from '../inspector/JsonView';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { Label } from '../ui/Label';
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

export interface NodePanelProps {
  stages: NodeStages | null;
  /** The node's sprites, cut from the atlases; none while they load or when the node draws none. */
  sprites: readonly StripImage[];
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

export function NodePanel({ stages, sprites, patch, allocation, onHide }: NodePanelProps) {
  let body: ReactNode;

  if (stages === null) {
    body = (
      <DetailHead badges={['No selection']} title="No node picked" onHide={onHide}>
        <p>Pick a node in the tree or the list.</p>
      </DetailHead>
    );
  } else if (stages.exported === undefined && stages.core === undefined) {
    body = (
      <DetailHead badges={[String(stages.skill)]} title={`No node ${stages.skill}`} onHide={onHide}>
        <p>This tree has no node with that id.</p>
      </DetailHead>
    );
  } else {
    const kind = stages.placed?.kind ?? (stages.core && classifyNode(stages.core));

    body = (
      <>
        <DetailHead
          badges={[stages.placed?.kind ?? 'not in the scene', String(stages.skill)]}
          title={stages.shown?.name ?? `Node ${stages.skill}`}
          onHide={onHide}
        >
          <StatBlock stats={stages.shown?.stats ?? []} />
        </DetailHead>
        <StageTabs
          stages={{
            extractor: {
              caption: "ExportNode · tree-extractor's data.json",
              value: stages.exported,
              ...(sprites.length > 0 && {
                extra: (
                  <ImageStrip
                    caption="assets/ · the sprites tree-extractor packed, under the keys tree-react draws the node by"
                    images={sprites}
                  />
                ),
              }),
            },
            core: { caption: 'TreeNode · after normalizeGggTree', value: stages.core },
            scene: {
              caption: 'PlacedNode · placed and sized by buildScene',
              value: stages.placed,
              ...(stages.effect !== undefined && {
                extra: (
                  <>
                    <p className="caption">
                      PlacedEffect · the background pattern, from scene.masteryEffects. It lights up (active) once any
                      node connected to this one is allocated.
                    </p>
                    <JsonView value={stages.effect} />
                  </>
                ),
              }),
            },
            code: codeSample(stages.skill, patch, allocation, stages.effect !== undefined),
            // A node the scene does not draw (a class start) still has a kind, from its core data.
            ...(kind !== undefined && { docs: nodeHowItWorks(kind) }),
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
