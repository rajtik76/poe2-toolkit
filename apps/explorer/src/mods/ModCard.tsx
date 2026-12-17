import type { Mod } from '@poe2-toolkit/mod-extractor';
import { clamped } from '../ui/clamped';
import { Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
import { Select } from '../ui/Select';
import type { ModLines, ModOnBase } from './modBuild';
import { NO_MOD } from './urlState';
import type { ModsPick } from './urlState';

export interface ModCardProps {
  id: string;
  mod: Mod;
  pick: ModsPick;
  /** The value of each roll shown. */
  values: readonly number[];
  lines: ModLines;
  /** The bases it rolls on, by name; the select's options. */
  bases: readonly string[];
  /** The mod on the base shown; null where it rolls on none. */
  onBase: ModOnBase | null;
  onChange: (pick: ModsPick) => void;
}

/** A line list, or a dash for a mod that writes none. */
function Lines({ lines }: { lines: readonly string[] }) {
  return lines.length === 0 ? <p className="caption">No line: the stat descriptions write none.</p> : <ul className="mod-lines">{lines.map((line, i) => <li key={i}>{line}</li>)}</ul>;
}

/** The picked mod: its lines over its range, a value for each roll and its lines there, and on a base its weight and tier. */
export function ModCard({ id, mod, pick, values, lines, bases, onBase, onChange }: ModCardProps) {
  return (
    <>
      <header className="item-head">
        <h2>{mod.name ?? id}</h2>
        <IconButton label="Close the mod, back to all mods" onClick={() => onChange(NO_MOD)}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 2 L10 10 M10 2 L2 10" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </IconButton>
      </header>
      <div className="mod-card">
        <p className="gem-key">{`${id} · ${mod.domain} · ${mod.generationType} · level ${mod.level}`}</p>
        <p className="caption">Over its range · renderRange</p>
        <Lines lines={lines.range} />
        {mod.rolls.length > 0 && (
          <Field label="Roll">
            {(label) => (
              <div className="mod-rolls">
                {mod.rolls.map((roll, j) => (
                  <input
                    key={roll.stat}
                    className="ui-number-input"
                    type="number"
                    min={Math.min(roll.min, roll.max)}
                    max={Math.max(roll.min, roll.max)}
                    value={values[j]}
                    aria-label={`${label} ${roll.stat} (${roll.min}-${roll.max})`}
                    onChange={(event) =>
                      onChange({
                        ...pick,
                        roll: values.map((value, at) => (at === j ? clamped(event.target.value, Math.min(roll.min, roll.max), Math.max(roll.min, roll.max), value) : value)),
                      })
                    }
                  />
                ))}
              </div>
            )}
          </Field>
        )}
        <p className="caption">At the roll · renderBlock</p>
        <Lines lines={lines.rolled} />
        <p className="caption">{`Shown ${JSON.stringify(lines.shown)} · back to raw values by rawModValues ${JSON.stringify(lines.raw)}`}</p>
        {onBase === null ? (
          <p className="caption">It rolls on no base of the data: its domain or its spawn weights keep it off every item.</p>
        ) : (
          <>
            <Field label="On a base">
              {(label) => (
                <Select value={onBase.base} options={bases.map((name) => ({ value: name, label: name }))} onChange={(base) => onChange({ ...pick, base })} labelledBy={label} />
              )}
            </Field>
            <p className="mod-on-base">
              {`spawnWeight ${onBase.spawnWeight} · gameTier ${onBase.gameTier === null ? 'none' : `T${onBase.gameTier}`}`}
            </p>
          </>
        )}
      </div>
    </>
  );
}
