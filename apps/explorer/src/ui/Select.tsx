import { Select as HeadlessSelect } from '@headlessui/react';

export interface SelectOption {
  value: string;
  label: string;
}

/** One of a list, Headless UI's Select: the native select, so the keys and a phone's picker work as the system's do. */
export function Select({
  value,
  options,
  onChange,
  label,
  labelledBy,
}: {
  value: string;
  options: readonly SelectOption[];
  onChange: (value: string) => void;
  /** Its own name, where no Field labels it. */
  label?: string;
  labelledBy?: string;
}) {
  return (
    <HeadlessSelect className="ui-select" value={value} aria-label={label} aria-labelledby={labelledBy} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </HeadlessSelect>
  );
}
