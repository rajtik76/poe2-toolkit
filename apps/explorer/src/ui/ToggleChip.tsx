import type { ReactNode } from 'react';

/** A small toggle, as for filters: several can be on at once. */
export function ToggleChip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="ui-chip" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
