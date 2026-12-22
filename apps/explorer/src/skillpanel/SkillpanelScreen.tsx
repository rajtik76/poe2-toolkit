import { characterSupportProblem, moveProblem, moveSupport, socketSupport, unsocketSupport } from '@poe2-toolkit/gem-core';
import { SkillPanelView } from '@poe2-toolkit/skillpanel-react';
import type { SkillPanelTarget } from '@poe2-toolkit/skillpanel-react';
import { buildScene } from '@poe2-toolkit/skillpanel-scene';
import type { PanelSkill, SkillPanelSceneData } from '@poe2-toolkit/skillpanel-scene';
import { buildTooltip } from '@poe2-toolkit/tooltip-core';
import type { Tooltip } from '@poe2-toolkit/tooltip-core';
import { useMemo, useRef, useState } from 'react';
import type { GemSource } from '../data/gemBundle';
import { gemTooltipInput } from '../data/gemTooltip';
import { skillpanelArtUrl, skillTooltipArtUrl } from '../data/skillpanelBundle';
import type { SkillpanelSource } from '../data/skillpanelBundle';
import type { TooltipSource } from '../data/tooltipBundle';
import { useFitWidth } from '../paperdoll/useFitWidth';
import { SheetBar } from '../shell/SheetBar';
import { SheetScreen } from '../shell/SheetScreen';
import { SAMPLE_CHARACTER, sampleSkills } from './sampleSkills';
import { SkillpanelPanel } from './SkillpanelPanel';
import { SkillpanelSidebar } from './SkillpanelSidebar';
import type { SkillPick } from './urlState';

export interface SkillpanelScreenProps {
  source: SkillpanelSource;
  gems: GemSource;
  /** tooltip-extractor's data, what the tooltips are drawn with; null until it loads. */
  tooltips: TooltipSource | null;
  /** The data root: the window under `skillpanel/`, the gems under `gems/`. */
  base: string;
  initialPick: SkillPick;
  /** Reports the pick, to keep it in the URL. */
  onPick: (pick: SkillPick) => void;
}

/** The window's width before the stage is measured: half the game's reference. */
const WIDTH = 485;

/** The example character's skills in the skills window, each skill's and support's tooltip on hover, its supports to change. */
export function SkillpanelScreen({ source, gems, tooltips, base, initialPick, onPick }: SkillpanelScreenProps) {
  const [pick, setPick] = useState(initialPick);
  const data = useMemo(
    (): SkillPanelSceneData => ({ layout: source.layout, gems: gems.gems, scaling: gems.scaling, kalguuranSupportLimits: source.kalguuranSupportLimits }),
    [source, gems],
  );
  const [skills, setSkills] = useState(() => sampleSkills(data.gems));
  const stage = useRef<HTMLDivElement>(null);
  // The wheel scrolls the rows here, so it does not zoom.
  const { width } = useFitWidth(stage, source.layout.width / source.layout.height, WIDTH, false);
  const scene = useMemo(() => buildScene(data, skills, { character: SAMPLE_CHARACTER }), [data, skills]);
  const artUrl = useMemo(() => skillpanelArtUrl(base, gems), [base, gems]);
  const tooltipArt = useMemo(() => skillTooltipArtUrl(base, gems), [base, gems]);
  const nameOf = (key: string) => (Object.hasOwn(data.gems, key) ? data.gems[key]!.name : key);

  const change = (index: number, next: (skill: PanelSkill) => PanelSkill) => setSkills(skills.map((skill, at) => (at === index ? next(skill) : skill)));
  const select = (next: SkillPick) => {
    setPick(next);
    onPick(next);
  };
  const instances = skills.map(({ skill }) => skill);
  const held = skills.map(({ skill }) => ({ gem: skill.gem, supports: skill.supports.filter((support) => support !== null) }));
  const gemTooltip = (key: string, level: number | undefined): Tooltip | null => {
    // A support's boxes list the skills of this window, and its brackets count its supports.
    const input = gemTooltipInput(gems, key, level, held);

    return input === null || tooltips === null ? null : buildTooltip(input, tooltips.data);
  };
  // A command's is its minion's: the data has no tooltip of its own for it.
  const tooltipOf = (target: SkillPanelTarget): Tooltip | null =>
    target.kind === 'support' ? gemTooltip(target.socket.support!, undefined) : gemTooltip(target.row.skill.gem, target.row.skill.level);

  const row = pick.skill === null ? undefined : scene.rows[pick.skill];
  const socket = row === undefined || pick.socket === null ? undefined : row.supports[pick.socket];
  // The supports the socket picked takes, by name.
  const fitting = useMemo(
    () =>
      pick.skill === null || pick.socket === null || skills[pick.skill] === undefined
        ? null
        : Object.entries(data.gems)
            .filter(([key]) => characterSupportProblem(data, SAMPLE_CHARACTER, skills.map(({ skill }) => skill), pick.skill!, pick.socket!, key) === null)
            .map(([key, gem]) => ({ key, name: gem.name }))
            .sort((a, b) => a.name.localeCompare(b.name)),
    [data, skills, pick],
  );
  const picked =
    row === undefined ? null : socket === undefined ? tooltipOf({ kind: 'skill', row }) : socket.support === null ? null : tooltipOf({ kind: 'support', row, socket });

  return (
    <SheetScreen
      bar={<SheetBar sheet="skills" stats={`${scene.rows.length} skills in the example · level ${SAMPLE_CHARACTER.level}`}>{null}</SheetBar>}
      left={{
        label: 'skill list',
        content: (hide) => (
          <SkillpanelSidebar
            scene={scene}
            nameOf={nameOf}
            pick={pick}
            onPick={select}
            fitting={fitting}
            onSocket={(support) =>
              change(pick.skill!, (shown) => ({
                ...shown,
                skill: support === null ? unsocketSupport(shown.skill, pick.socket!) : socketSupport(data, shown.skill, pick.socket!, support),
              }))
            }
            onHide={hide}
          />
        ),
      }}
      canvas={
        <div className="skillpanel-stage" ref={stage}>
          <SkillPanelView
            scene={scene}
            artUrl={artUrl}
            width={width}
            onToggle={(index) => change(index, (shown) => ({ ...shown, collapsed: shown.collapsed !== true }))}
            canMove={(from, to) => moveProblem(data, SAMPLE_CHARACTER, instances, from, to) === null}
            onMove={(from, to) => {
              const moved = moveSupport(data, SAMPLE_CHARACTER, instances, from, to);

              setSkills(skills.map((shown, at) => ({ ...shown, skill: moved[at]! })));
              // What was moved stays picked.
              select({ skill: to.skill, socket: to.index });
            }}
            onMinions={(index, by) => change(index, (shown) => ({ ...shown, minions: Math.max(0, shown.minions! + by) }))}
            onSelect={(target) => select({ skill: target.row.index, socket: target.kind === 'support' ? target.socket.index : null })}
            {...(row !== undefined && { highlighted: { row: row.index, ...(socket !== undefined && { socket: socket.index }) } })}
            {...(tooltips !== null && { tooltips: { data: tooltips.data, artUrl: tooltipArt, tooltip: tooltipOf } })}
          />
        </div>
      }
      right={{
        label: 'detail panel',
        content: (hide) => <SkillpanelPanel patch={source.patch} data={data} scene={scene} skills={skills} pick={pick} nameOf={nameOf} tooltip={picked} onHide={hide} />,
      }}
    />
  );
}
