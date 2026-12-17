import { Input } from '@headlessui/react';
import { clamped } from './clamped';

/**
 * A whole number kept to a range, Headless UI's Input: an item level, a roll's value. A value that does not read keeps
 * the old one. `onCommit` runs once the number is set (the field left, or Enter), for what must not follow every key:
 * "75" passes through "7".
 */
export function NumberInput({
  value,
  min,
  max,
  onChange,
  onCommit,
  label,
  labelledBy,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
  /** Its own name, where no Field labels it. */
  label?: string;
  labelledBy?: string;
}) {
  return (
    <Input
      className="ui-number-input"
      type="number"
      min={min}
      max={max}
      value={value}
      aria-label={label}
      aria-labelledby={labelledBy}
      onChange={(event) => onChange(clamped(event.target.value, min, max, value))}
      onBlur={onCommit}
      onKeyDown={(event) => event.key === 'Enter' && onCommit?.()}
    />
  );
}
