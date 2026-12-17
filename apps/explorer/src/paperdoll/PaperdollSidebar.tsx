import type { PaperdollScene } from '@poe2-toolkit/paperdoll-core';
import { Field } from '../ui/Field';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { holds } from './names';

export interface PaperdollSidebarProps {
  scene: PaperdollScene;
  /** The slot picked, null for none. */
  picked: string | null;
  onPick: (slot: string | null) => void;
  /** How many weapon sets, and whether the third ring: the toggles' state. */
  sets: 2 | 3;
  ring3: boolean;
  onToggleThirdSet: () => void;
  onToggleThirdRing: () => void;
  /** Rolls the example's mods again. */
  onRoll: () => void;
  onHide: () => void;
}

/** What the character has (a third weapon set, a third ring), the example's rolls, then every slot with what it holds. */
export function PaperdollSidebar({ scene, picked, onPick, sets, ring3, onToggleThirdSet, onToggleThirdRing, onRoll, onHide }: PaperdollSidebarProps) {
  return (
    <Sidebar title={`Slots · ${scene.slots.length}`} label="slot list" onHide={onHide}>
      <div className="filters">
        <Field label="The character has">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              <ToggleChip pressed={sets === 3} onClick={onToggleThirdSet}>
                a third weapon set
              </ToggleChip>
              <ToggleChip pressed={ring3} onClick={onToggleThirdRing}>
                a third ring
              </ToggleChip>
            </div>
          )}
        </Field>
        <Field label="Example">
          {() => (
            <button type="button" className="ui-chip" onClick={onRoll}>
              Roll the mods again
            </button>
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
