import type { CatalogClass } from '@poe2-toolkit/tree-core';
import { Sidebar } from '../ui/Sidebar';
import { HUB, samePick } from './pick';
import type { ClassPick } from './pick';

function Row({ name, id, nested = false, current, onClick }: { name: string; id: string; nested?: boolean; current: boolean; onClick: () => void }) {
  return (
    <button type="button" className={nested ? 'node-row nested' : 'node-row'} aria-current={current} onClick={onClick}>
      <span className="name">{name}</span>
      <span className="id">{id}</span>
    </button>
  );
}

/** The hub, then every class with its ascendancies under it, from tree-extractor's classes.json. */
export function ClassList({
  classes,
  pick,
  onPick,
  onHide,
}: {
  classes: readonly CatalogClass[];
  pick: ClassPick;
  onPick: (pick: ClassPick) => void;
  onHide: () => void;
}) {
  const row = (target: ClassPick) => ({ current: samePick(pick, target), onClick: () => onPick(target) });

  return (
    <Sidebar title={`Classes · ${classes.length}`} label="class list" onHide={onHide}>
      <ul className="class-list">
        <li>
          <Row name="Hub" id="centre" {...row(HUB)} />
        </li>
        {classes.map((cls) => (
          <li key={cls.id}>
            <Row name={cls.name} id={String(cls.id)} {...row({ kind: 'class', classId: cls.id })} />
            <ul>
              {cls.ascendancies.map((asc) => (
                <li key={asc.id}>
                  <Row name={asc.name} id={asc.internalId} nested {...row({ kind: 'ascendancy', classId: cls.id, ascendancy: asc.id })} />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Sidebar>
  );
}
