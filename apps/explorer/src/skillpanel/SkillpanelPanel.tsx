import type { PanelSlot, SkillPanelScene, SkillPanelSceneData } from '@poe2-toolkit/skillpanel-scene';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { SKILLPANEL_HOW_IT_WORKS } from '../docs/skillpanelNotes';
import { SKILLPANEL_INTRO } from '../docs/toolkitIntro';
import { ToolkitIntroBlock } from '../docs/ToolkitIntroBlock';
import { CaptionedJson } from '../inspector/CaptionedJson';
import { DetailHead, DetailPanel, StageTabs } from '../inspector/StagePanel';
import { skillpanelCode } from './skillpanelCode';
import { SKILLPANEL_REACT_STAGE, SKILLPANEL_TABS } from './skillpanelTabs';
import type { SkillPick } from './urlState';

export interface SkillpanelPanelProps {
  patch: string;
  data: SkillPanelSceneData;
  scene: SkillPanelScene;
  /** The example's skills, what the code builds the scene from. */
  skills: readonly PanelSlot[];
  pick: SkillPick;
  nameOf: (key: string) => string;
  /** The tooltip of the skill or the support picked, null for none or until the tooltip data loads. */
  tooltip: Tooltip | null;
  onHide: () => void;
}

export function SkillpanelPanel({ patch, data, scene, skills, pick, nameOf, tooltip, onHide }: SkillpanelPanelProps) {
  const row = pick.skill === null ? undefined : scene.rows[pick.skill];

  if (row === undefined) {
    return (
      <DetailPanel drawing="skills" patch={patch}>
        <DetailHead badges={['No selection']} title={pick.skill === null ? 'No skill picked' : `No skill ${pick.skill + 1}`} onHide={onHide}>
          <p>{pick.skill === null ? 'Pick a skill in the list, or a skill or a support socket in the window.' : 'The example has no skill there.'}</p>
        </DetailHead>
        <ToolkitIntroBlock intro={SKILLPANEL_INTRO} />
        <CaptionedJson caption="SupportCapacity · supportCapacity: the supports of all the skills, of how many the character may have" value={scene.capacity.counts} />
      </DetailPanel>
    );
  }

  const socket = pick.socket === null ? null : (row.supports[pick.socket] ?? null);
  const key = socket === null ? (row.skill?.gem ?? null) : socket.support;
  const title = key !== null ? nameOf(key) : socket === null ? 'Empty skill slot' : 'Empty support socket';
  const gem = key !== null && Object.hasOwn(data.gems, key) ? data.gems[key] : undefined;

  return (
    <DetailPanel drawing="skills" patch={patch}>
      <DetailHead badges={[socket === null ? 'slot' : `socket ${socket.index + 1}`, ...(socket?.problem ? [socket.problem] : [])]} title={title} onHide={onHide}>
        <p className="gem-key">{key ?? row.label ?? `slot ${row.index + 1}`}</p>
      </DetailHead>
      <StageTabs
        tabs={SKILLPANEL_TABS}
        stages={{
          extractor: {
            caption: 'SkillPanelData.row · skillpanel.json: a row of the window, its art and where each piece sits',
            value: data.layout.row,
            extra: (
              <>
                <CaptionedJson caption={`SkillPanelData.sockets.${row.collapsed ? 'collapsed' : 'expanded'} · its sockets`} value={data.layout.sockets[row.collapsed ? 'collapsed' : 'expanded']} />
                {gem !== undefined && <CaptionedJson caption={`Gem · gems.json, under ${key}`} value={gem} />}
              </>
            ),
          },
          core: {
            caption: "SkillInstance · gem-core's skill: its gem, level and supports; null for an empty slot",
            value: row.skill,
            extra: <CaptionedJson caption="SupportCapacity · supportCapacity over all the skills" value={scene.capacity.counts} />,
          },
          scene: {
            caption: socket === null ? "SceneRow · buildScene's row: every piece of it placed" : 'SceneSupportSocket · what to draw in the socket, and why the support should not be there',
            value: socket ?? row,
            extra: tooltip !== null && <CaptionedJson caption="Tooltip · buildTooltip of the gem" value={tooltip} />,
          },
          react: { caption: 'SkillPanelView · what it is handed, and the CSS an app restyles it with (the drawing shows it)', value: SKILLPANEL_REACT_STAGE },
          code: skillpanelCode(pick, skills, patch),
          docs: SKILLPANEL_HOW_IT_WORKS,
        }}
      />
    </DetailPanel>
  );
}
