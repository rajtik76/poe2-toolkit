import { Input } from '@headlessui/react';

/** A list's search, Headless UI's Input. */
export function SearchInput({
  value,
  onChange,
  labelledBy,
}: {
  value: string;
  onChange: (value: string) => void;
  labelledBy: string;
}) {
  return <Input type="search" className="ui-search" value={value} aria-labelledby={labelledBy} onChange={(event) => onChange(event.target.value)} />;
}
