import type { PaperdollScene } from '@poe2-toolkit/paperdoll-core';
import { Field } from '../ui/Field';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sidebar } from '../ui/Sidebar';
import { holds } from './names';

export interface PaperdollSidebarProps {
  scene: PaperdollScene;
  /** The slot picked, null for none. */
  picked: string | null;
  onPick: (slot: string | null) => void;
  onWeaponSet: (set: 1 | 2) => void;
  onHide: () => void;
}

/** The weapon set shown, then every slot of the panel with what it holds. */
export function PaperdollSidebar({ scene, picked, onPick, onWeaponSet, onHide }: PaperdollSidebarProps) {
  return (
    <Sidebar title={`Slots · ${scene.slots.length}`} label="slot list" onHide={onHide}>
      <div className="filters">
        <Field label="Weapon set">
          {(id) => (
            <SegmentedControl
              value={String(scene.weaponSet) as '1' | '2'}
              segments={[
                { value: '1', label: 'I' },
                { value: '2', label: 'II' },
              ]}
              onChange={(value) => onWeaponSet(value === '2' ? 2 : 1)}
              labelledBy={id}
            />
          )}
        </Field>
      </div>
      <button type="button" className="node-row bundle-row" aria-current={picked === null} onClick={() => onPick(null)}>
        <span className="name">The whole doll</span>
        <span className="id">scene</span>
      </button>
      {scene.slots.map((slot) => (
        <button key={slot.id} type="button" className="node-row" aria-current={slot.id === picked} onClick={() => onPick(slot.id)}>
          <span className="name">{holds(slot)}</span>
          <span className="id">{slot.id}</span>
        </button>
      ))}
    </Sidebar>
  );
}
