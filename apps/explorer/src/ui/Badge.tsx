import type { ReactNode } from 'react';

/** A small outlined tag in the brand orange, for facts about the thing shown: its kind, its id. */
export function Badge({ children }: { children: ReactNode }) {
  return <span className="ui-badge">{children}</span>;
}
