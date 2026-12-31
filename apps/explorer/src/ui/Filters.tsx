import type { ReactNode } from 'react';
import { SearchInput } from './SearchInput';

/**
 * A sidebar's search and filters, with the same spacing on every sheet: a SearchField, with a FilterMenu beside it, or
 * Chips for a few values and FilterSelect for many under it.
 */
export function Filters({ children }: { children: ReactNode }) {
  return <div className="filters">{children}</div>;
}

/** The search of a list. Its label says what it searches in ("Name, stat or id"). */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <SearchInput value={value} onChange={onChange} label={label} />;
}
