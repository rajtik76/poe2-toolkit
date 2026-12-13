import type { ReactNode } from 'react';
import { Label } from './Label';
import { HideButton } from './Panel';

/** The left panel: a titled bar with the button that hides it, then the panel's own content. */
export function Sidebar({ title, label, onHide, children }: { title: string; label: string; onHide: () => void; children: ReactNode }) {
  return (
    <aside className="sidebar">
      <div className="panel-bar">
        <Label>{title}</Label>
        <HideButton side="left" label={label} onClick={onHide} />
      </div>
      {children}
    </aside>
  );
}
