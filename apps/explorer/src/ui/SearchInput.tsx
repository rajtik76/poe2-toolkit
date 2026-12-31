import { Input } from '@headlessui/react';

/** A list's search, Headless UI's Input: its label stands in the empty box. */
export function SearchInput({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return <Input type="search" className="ui-search" value={value} aria-label={label} placeholder={label} onChange={(event) => onChange(event.target.value)} />;
}
