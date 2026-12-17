import { Field } from './Field';
import { ToggleChip } from './ToggleChip';

/** A row of chips for one filter, under its label: each value pressed while picked. */
export function Chips<T extends string>({
  label,
  values,
  picked,
  onToggle,
  tint,
  name = String,
}: {
  label: string;
  values: readonly T[];
  picked: ReadonlySet<T>;
  onToggle: (value: T) => void;
  /** The class that tints a value's chip, if the values have a colour of their own. */
  tint?: (value: T) => string;
  /** What a value's chip says, where it is not the value itself (a count beside it, a name for a key). */
  name?: (value: T) => string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <div className="kinds" role="group" aria-labelledby={id}>
          {values.map((value) => (
            <ToggleChip key={value} pressed={picked.has(value)} onClick={() => onToggle(value)} {...(tint && { className: tint(value) })}>
              {name(value)}
            </ToggleChip>
          ))}
        </div>
      )}
    </Field>
  );
}
