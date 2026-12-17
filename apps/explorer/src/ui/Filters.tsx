import type { ReactNode } from 'react';
import { Field } from './Field';
import { SearchInput } from './SearchInput';

/**
 * A sidebar's search and filters, one under another with the same spacing on every sheet: a SearchField, Chips for a
 * few values, FilterSelect for many.
 */
export function Filters({ children }: { children: ReactNode }) {
  return <div className="filters">{children}</div>;
}

/** The search of a list, under its label: what it searches in ("Search name / stat / id"). */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <Field label={label}>{(id) => <SearchInput value={value} onChange={onChange} labelledBy={id} />}</Field>;
}
