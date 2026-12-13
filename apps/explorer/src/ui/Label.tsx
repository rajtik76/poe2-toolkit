import type { ReactNode } from 'react';

/** The small mono caption used across the sheet: field names, counts, meta lines. */
export function Label({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span className="ui-label" id={id}>
      {children}
    </span>
  );
}
