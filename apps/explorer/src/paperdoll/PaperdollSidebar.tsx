import type { OffHandRule, PaperdollScene } from '@poe2-toolkit/paperdoll-core';
import { Field } from '../ui/Field';
import { Sidebar } from '../ui/Sidebar';
import { ToggleChip } from '../ui/ToggleChip';
import { holds } from './names';
import { OFF_HAND_RULES } from './urlState';

/** Each passive as the game names it. */
const RULE_NAMES: Record<OffHandRule, string> = {
  giantsBlood: "Giant's Blood",
  lordOfTheWilds: 'Lord of the Wilds',
  instrumentsOfPower: 'Instruments of Power',
  arcaneArchery: 'Arcane Archery',
};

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
  /** The passives that let an off hand beside a two-handed weapon, and their toggle. */
  rules: readonly OffHandRule[];
  onToggleRule: (rule: OffHandRule) => void;
  /** Rolls the example's mods again. */
  onRoll: () => void;
  onHide: () => void;
}

/** What the character has (a third weapon set, a third ring), the example's rolls, then every slot with what it holds. */
export function PaperdollSidebar({ scene, picked, onPick, sets, ring3, onToggleThirdSet, onToggleThirdRing, rules, onToggleRule, onRoll, onHide }: PaperdollSidebarProps) {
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
        <Field label="Beside a two-handed weapon">
          {(id) => (
            <div className="kinds" role="group" aria-labelledby={id}>
              {OFF_HAND_RULES.map((rule) => (
                <ToggleChip key={rule} pressed={rules.includes(rule)} onClick={() => onToggleRule(rule)}>
                  {RULE_NAMES[rule]}
                </ToggleChip>
              ))}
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
      {/* The example's items the scene does not draw: a slot this character has not. */}
      {scene.unshown.length > 0 && (
        <p className="unshown">Not drawn: {scene.unshown.map((each) => `${each.slot} (${each.reason === 'not-unlocked' ? 'not unlocked' : 'no such slot'})`).join(', ')}</p>
      )}
      {scene.slots.map((slot) => (
        <button key={slot.id} type="button" className="node-row" aria-current={slot.id === picked} onClick={() => onPick(slot.id)}>
          <span className="name">{holds(slot)}</span>
          <span className="id">{slot.id}</span>
        </button>
      ))}
    </Sidebar>
  );
}
