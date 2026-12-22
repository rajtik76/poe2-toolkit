import type { SceneRow, SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { Sidebar } from '../ui/Sidebar';
import type { SkillPick } from './urlState';

/** A support that goes in the socket picked. */
export interface FittingSupport {
  key: string;
  name: string;
}

export interface SkillpanelSidebarProps {
  scene: SkillPanelScene;
  /** A gem's name by its key; the key for one the data lacks. */
  nameOf: (key: string) => string;
  pick: SkillPick;
  onPick: (pick: SkillPick) => void;
  /** The supports that go in the socket picked; null while none is. */
  fitting: readonly FittingSupport[] | null;
  /** Puts a support in the socket picked, or empties it. */
  onSocket: (support: string | null) => void;
  onHide: () => void;
}

/** What gives a skill, as its row says it. */
const SOURCES = { item: 'item', passive: 'ascendancy', weapon: 'weapon' } as const;

const kindOf = (row: SceneRow): string => (row.skill.source === undefined ? 'gem' : SOURCES[row.skill.source]);

/** The example's skills with their sockets, and while a socket is picked the supports that go in it. */
export function SkillpanelSidebar({ scene, nameOf, pick, onPick, fitting, onSocket, onHide }: SkillpanelSidebarProps) {
  const socket = pick.skill !== null && pick.socket !== null ? scene.rows[pick.skill]?.supports[pick.socket] : undefined;

  return (
    <Sidebar title={`Skills · ${scene.rows.length}`} label="skill list" onHide={onHide}>
      <button type="button" className="node-row bundle-row" aria-current={pick.skill === null} onClick={() => onPick({ skill: null, socket: null })}>
        <span className="name">The whole window</span>
        <span className="id">scene</span>
      </button>
      <div className="skill-list">
        {scene.rows.map((row) => (
          <button key={row.index} type="button" className="node-row" aria-current={row.index === pick.skill} onClick={() => onPick({ skill: row.index, socket: null })}>
            <span className="name">{nameOf(row.skill.gem)}</span>
            <span className="id">{`${kindOf(row)} · ${row.supports.filter((each) => each.support !== null).length}/${row.supports.length}`}</span>
          </button>
        ))}
        {fitting !== null && socket !== undefined && (
          <section aria-label="Supports that go there" className="fitting-supports">
            <p className="caption">{`Socket ${socket.index + 1} · ${fitting.length} supports go there · characterSupportProblem`}</p>
            {socket.support !== null && (
              <button type="button" className="node-row" onClick={() => onSocket(null)}>
                <span className="name">Empty the socket</span>
                <span className="id">unsocketSupport</span>
              </button>
            )}
            {fitting.map(({ key, name }) => (
              <button key={key} type="button" className="node-row" aria-current={key === socket.support} onClick={() => onSocket(key)}>
                <span className="name">{name}</span>
                <span className="id">{key}</span>
              </button>
            ))}
          </section>
        )}
      </div>
    </Sidebar>
  );
}
