import type { Mod } from '@poe2-toolkit/mod-extractor';
import type { Line } from '@poe2-toolkit/tooltip-core';
import { Field } from '../ui/Field';
import { IconButton } from '../ui/IconButton';
import { NumberInput } from '../ui/NumberInput';
import { Select } from '../ui/Select';
import type { SelectOption } from '../ui/Select';
import type { ModLines, ModOnBase } from './modBuild';
import { markedLines, ModText } from './ModText';
import type { ModTextKit } from './ModText';
import { NO_MOD } from './urlState';
import type { ModsPick } from './urlState';

export interface ModCardProps {
  id: string;
  mod: Mod;
  pick: ModsPick;
  /** The value of each roll shown. */
  values: readonly number[];
  lines: ModLines;
  /** Its lines at the roll as an item shows them (tooltip-core's `modLines`); null until the tooltip data loads. */
  itemLines: readonly Line[] | null;
  /** The bases it rolls on, by name; the select's options. */
  bases: readonly SelectOption[];
  /** The mod on the base shown; null where it rolls on none. */
  onBase: ModOnBase | null;
  onChange: (pick: ModsPick) => void;
  /** What its lines are drawn with in the game's text; null until the tooltip data loads. */
  kit: ModTextKit | null;
}

/** Its lines in the game's text, or a note for a mod that writes none. */
function Lines({ markup, plain, kit }: { markup: readonly string[]; plain: readonly string[]; kit: ModTextKit | null }) {
  return plain.length === 0 ? (
    <p className="caption">No line: the stat descriptions write none.</p>
  ) : (
    <div className="mod-lines">
      <ModText lines={markedLines(markup)} plain={plain} kit={kit} />
    </div>
  );
}

/** Where else the mod comes from: desecration (desecrated), a Bloodmark (bloodforged), an essence and the item classes it goes on, a Liquid Emotion and the jewels; the skills it grants. */
function Sources({ mod }: { mod: Mod }) {
  const classes = mod.essenceItemClasses;
  const jewels = mod.liquidEmotionBases;
  const skills = mod.grantedSkills;

  return (
    <>
      {mod.desecrated && <p className="caption">Desecrated · of the desecrated pool, never rolled naturally (desecrated)</p>}
      {mod.bloodforged && <p className="caption">Bloodforged · from a Bloodmark, always fractured, one on an item (bloodforged)</p>}
      {classes !== undefined && (
        <p className="caption">
          {`From an essence · on ${classes.length === 0 ? 'no item class the data names' : classes.join(', ')} (essenceItemClasses)`}
        </p>
      )}
      {jewels !== undefined && <p className="caption">{`From a Liquid Emotion · on ${jewels.join(', ')} (liquidEmotionBases)`}</p>}
      {skills !== undefined && (
        <p className="caption">{`Grants Skill · ${skills.map((skill) => `${skill.name} (${skill.gem}, ${skill.minLevel === skill.maxLevel ? 'level' : 'level 1 to'} ${skill.maxLevel})`).join(', ')} (grantedSkills)`}</p>
      )}
    </>
  );
}

/** Which other mods of its item each roll raises, one line per roll that does. */
function Raises({ mod }: { mod: Mod }) {
  return mod.rolls.map(({ stat, raises }) =>
    raises === undefined ? null : (
      <p key={stat} className="caption">
        {`Raises the item's other mods · ${JSON.stringify(raises)} (raises)`}
      </p>
    ),
  );
}

/** The rolls whose value stands for a name, one line per roll. */
function Named({ mod }: { mod: Mod }) {
  return mod.rolls.map(({ stat, named }) =>
    named === undefined ? null : (
      <p key={stat} className="caption">
        {`Its value stands for a name, no amount · ${stat} (named)`}
      </p>
    ),
  );
}

/** The picked mod: its lines over its range, a value for each roll and its lines there, and on a base its weight and tier. */
export function ModCard({ id, mod, pick, values, lines, itemLines, bases, onBase, onChange, kit }: ModCardProps) {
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
        {mod.tags.length > 0 && (
          <p className="mod-tags">
            {mod.tags.map((tag) => (
              <span key={tag} className="mod-tag">
                {tag}
              </span>
            ))}
          </p>
        )}
        <Sources mod={mod} />
        <Raises mod={mod} />
        <Named mod={mod} />
        <p className="caption">Over its range · renderRange</p>
        <Lines markup={lines.rangeMarkup} plain={lines.range} kit={kit} />
        {mod.rolls.length > 0 && (
          <Field label="Roll">
            {(label) => (
              <div className="mod-rolls">
                {mod.rolls.map((roll, j) => (
                  <NumberInput
                    key={roll.stat}
                    value={values[j]!}
                    min={Math.min(roll.min, roll.max)}
                    max={Math.max(roll.min, roll.max)}
                    label={`${label} ${roll.stat} (${roll.min}-${roll.max})`}
                    onChange={(value) => onChange({ ...pick, roll: values.map((old, at) => (at === j ? value : old)) })}
                  />
                ))}
              </div>
            )}
          </Field>
        )}
        {mod.rolls.length > 0 && (
          <p className="caption">{`Shown over its range ${JSON.stringify(mod.rolls.map((roll) => [roll.displayMin, roll.displayMax]))} · displayMin, displayMax`}</p>
        )}
        {mod.rolls.map(({ stat, unit }) => unit !== undefined && (
          <p key={stat} className="caption">{`Written in its unit ${JSON.stringify(unit)} · unit`}</p>
        ))}
        <p className="caption">At the roll · renderBlock</p>
        <Lines markup={lines.rolledMarkup} plain={lines.rolled} kit={kit} />
        {itemLines !== null && itemLines.length > 0 && (
          <>
            <p className="caption">As an item shows it · modLines</p>
            <div className="mod-lines">
              <ModText lines={() => itemLines} plain={[]} kit={kit} />
            </div>
          </>
        )}
        <p className="caption">{`Shown ${JSON.stringify(lines.shown)} · back to raw values by rawModValues ${JSON.stringify(lines.raw)}`}</p>
        {onBase === null ? (
          <p className="caption">It rolls on no base of the data: its domain or its spawn weights keep it off every item.</p>
        ) : (
          <>
            <Field label="On a base">
              {(label) => (
                <Select value={onBase.base} options={bases} onChange={(base) => onChange({ ...pick, base })} labelledBy={label} />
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
