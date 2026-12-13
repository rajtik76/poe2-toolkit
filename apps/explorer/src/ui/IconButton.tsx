import type { ReactNode } from 'react';

/** A square button holding only an icon, so it needs a label for screen readers. */
export function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="ui-icon-button" aria-label={label} onClick={onClick}>
      {children}
    </button>
  );
}
