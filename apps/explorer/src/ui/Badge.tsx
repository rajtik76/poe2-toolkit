import type { ReactNode } from 'react';

/**
 * A small filled tag, for facts about the thing shown: its kind, its id. The fill is the deeper brand orange; a screen
 * can give it another through `className`, as long as the text stays readable on it.
 */
export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return <span className={className === undefined ? 'ui-badge' : `ui-badge ${className}`}>{children}</span>;
}
