import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import { TooltipView } from '@poe2-toolkit/tooltip-react';
import { atlasPoints, effectivePick, treeStats } from '@poe2-toolkit/tree-core';
import type { AtlasAllocation } from '@poe2-toolkit/tree-core';
import type { Scene } from '@poe2-toolkit/tree-scene';
import type { AtlasSource } from '../data/atlasBundle';
import { ATLAS_HOW_IT_WORKS } from '../docs/atlasNotes';
import { ATLAS_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { ImageStrip } from '../inspector/ImageStrip';
import type { StripImage } from '../inspector/ImageStrip';
import { DetailHead, DetailPanel, STAGE_TABS, StageTabs } from '../inspector/StagePanel';
import { StatBlock } from '../inspector/StatBlock';
import { StatBreakdown } from '../inspector/StatBreakdown';
import type { TooltipKit } from '../tree/HoverTooltip';
import { treeSourceName } from '../tree/treeSourceName';
import { Field } from '../ui/Field';
import { Select } from '../ui/Select';
import { Switch } from '../ui/Switch';
import { atlasCode } from './atlasCode';

export interface AtlasPanelProps {
  source: AtlasSource;
  /** The tree shown, by its id. */
  tree: string;
  scene: Scene;
  allocation: AtlasAllocation;
  /** The picked node, by skill id; one the Atlas does not have says so. */
  selected: number | null;
  /** The picked node's sprites, or what the tree's screen is drawn with; none while they load. */
  images: readonly StripImage[];
  tooltips: TooltipKit | null;
  onToggle: (skill: number) => void;
  onOption: (skill: number, option: number) => void;
  onHide: () => void;
}

/** The picked node at each stage from the game files to the drawing, or the tree itself with nothing picked. */
export function AtlasPanel({ source: { raw, data, patch }, tree, scene, allocation, selected, images, tooltips, onToggle, onOption, onHide }: AtlasPanelProps) {
  const node = selected === null ? undefined : data.nodes[selected];

  if (selected !== null && node === undefined) {
    return (
      <DetailPanel>
        <DetailHead badges={[String(selected)]} title={`No node ${selected}`} onHide={onHide}>
          <p>The Atlas has no node with that id.</p>
        </DetailHead>
      </DetailPanel>
    );
  }

  const isAllocated = node !== undefined && allocation.allocated.includes(node.skill);
  const option = isAllocated ? effectivePick(data, node.skill, allocation.variantChoices) : undefined;
  const points = atlasPoints(data, allocation);
  // A picked node is on the tree shown: another tree drops the pick.
  const placed = scene.nodes.find(({ skill }) => skill === selected);

  return (
    <DetailPanel>
      {node === undefined ? (
        <>
          <DetailHead badges={['No selection']} title={tree} onHide={onHide}>
            <p>Click a node to allocate the path to it, click it again to give it back.</p>
          </DetailHead>
          <ToolkitIntroBlock intro={ATLAS_INTRO} />
        </>
      ) : (
        <DetailHead badges={[placed!.kind, String(node.skill), ...(node.isFreeAllocate ? ['free'] : [])]} title={node.name} onHide={onHide}>
          {tooltips === null ? (
            <StatBlock label="Stats · game text" stats={node.stats} />
          ) : (
            <div className="panel-tooltip">
              <TooltipView tooltip={buildTooltip({ kind: 'node', id: node.skill, tree: data, allocation }, tooltips.data)} data={tooltips.data} artUrl={tooltips.artUrl} />
            </div>
          )}
          {node.requirement !== undefined && <p>In the game&apos;s data, not in its tooltip: {node.requirement}</p>}
          <div className="socket-jewel">
            <Field label="Allocated">{(id) => <Switch checked={isAllocated} onChange={() => onToggle(node.skill)} labelledBy={id} />}</Field>
          </div>
          {option !== undefined && (
            <div className="socket-jewel">
              <Field label="Option">
                {(id) => (
                  <Select
                    value={String(option)}
                    options={node.options!.map((each) => ({ value: String(each.id), label: each.name }))}
                    onChange={(value) => onOption(node.skill, Number(value))}
                    labelledBy={id}
                  />
                )}
              </Field>
            </div>
          )}
        </DetailHead>
      )}
      <StageTabs
        tabs={STAGE_TABS}
        stages={{
          extractor: {
            caption: node === undefined ? "AtlasTree · atlas-tree/data.json's atlasTrees: the root, the points and the art of this tree" : "AtlasNode · tree-extractor's atlas-tree/data.json",
            value: node === undefined ? raw.atlasTrees!.find(({ id }) => id === tree) : raw.nodes[node.skill],
            extra: images.length > 0 && <ImageStrip caption="atlas-tree/ · the sprites tree-extractor packed, and the background" images={images} />,
          },
          core: {
            caption: node === undefined ? 'AtlasPoints[] · atlasPoints(data, allocation): the points of each tree' : 'TreeNode · after normalizeGggTree',
            value: node ?? points,
            extra: (
              <>
                {node !== undefined && <CaptionedJson caption="AtlasPoints[] · atlasPoints(data, allocation): the points of each tree" value={points} />}
                <p className="caption">TreeStat[] · treeStats(data, allocation): what all the trees give, each total with its sources</p>
                <StatBreakdown stats={treeStats(data, allocation)} nameOf={treeSourceName} />
              </>
            ),
          },
          scene: {
            caption: node === undefined ? 'PlacedAtlas · scene.atlas: the background and the points counter, placed by buildAtlasScene' : 'PlacedNode · placed and sized by buildAtlasScene',
            value: node === undefined ? scene.atlas : placed,
            extra: node !== undefined && (
              <CaptionedJson
                caption="PlacedConnection[] · scene.connections: this node's lines"
                value={scene.connections.filter(({ from, to }) => from === selected || to === selected)}
              />
            ),
          },
          code: atlasCode(tree, selected, allocation, patch, option ?? null),
          docs: ATLAS_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
