import type { SceneRow, SkillPanelScene } from '@poe2-toolkit/skillpanel-scene';
import { Sidebar } from '../ui/Sidebar';
import type { SkillPick } from './urlState';

/** A support that goes in the socket picked, or in a meta gem's a skill. */
export interface FittingSupport {
  key: string;
  name: string;
}

export interface SkillpanelSidebarProps {
  scene: SkillPanelScene;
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

/** What a row holds: what gives its skill, and its sockets with a support in them of all it has. */
const holds = ({ skill, supports }: SceneRow): string =>
  skill === null ? 'no skill' : `${skill.source === undefined ? 'gem' : SOURCES[skill.source]} · ${supports.filter((each) => each.support !== null).length}/${supports.length}`;

/** The example's skills with their sockets, and while a socket is picked the supports that go in it. */
export function SkillpanelSidebar({ scene, pick, onPick, fitting, onSocket, onHide }: SkillpanelSidebarProps) {
  const socket = pick.skill !== null && pick.socket !== null ? scene.rows[pick.skill]?.supports[pick.socket] : undefined;

  return (
    <Sidebar title={`Slots · ${scene.rows.length}`} label="skill list" onHide={onHide}>
      <button type="button" className="node-row bundle-row" aria-current={pick.skill === null} onClick={() => onPick({ skill: null, socket: null })}>
        <span className="name">The whole window</span>
        <span className="id">scene</span>
      </button>
      <div className="skill-list">
        {scene.rows.map((row) => (
          <button key={row.index} type="button" className="node-row" aria-current={row.index === pick.skill} onClick={() => onPick({ skill: row.index, socket: null })}>
            <span className="name">{row.label ?? 'Empty slot'}</span>
            <span className="id">{holds(row)}</span>
          </button>
        ))}
        {fitting !== null && socket !== undefined && (
          <section aria-label="Gems that go there" className="fitting-supports">
            <p className="caption">{`Socket ${socket.index + 1} · ${fitting.length} gems go there · characterSupportProblem`}</p>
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
