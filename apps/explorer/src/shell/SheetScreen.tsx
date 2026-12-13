import { useState } from 'react';
import type { ReactNode } from 'react';
import { PanelRail, ResizeGrip, SidePanel } from '../ui/Panel';
import { PANEL_WIDTH } from '../ui/panelWidth';

/** A side panel: what its rail says when hidden, and its content, which gets the callback that hides it. */
export interface SheetPanel {
  label: string;
  content: (hide: () => void) => ReactNode;
}

/**
 * Every sheet's layout: its bar on top, then list | canvas | detail. Both side panels hide; the detail resizes. A
 * frozen canvas ignores the pointer, for a sheet whose drawing is a picture to look at, not to pan or click.
 */
export function SheetScreen({
  bar,
  left,
  canvas,
  right,
  frozen = false,
}: {
  bar: ReactNode;
  left: SheetPanel;
  canvas: ReactNode;
  right: SheetPanel;
  frozen?: boolean;
}) {
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [panelWidth, setPanelWidth] = useState<number>(PANEL_WIDTH.initial);

  return (
    <div className="sheet-screen">
      {bar}
      <div className="workspace">
        {leftOpen ? left.content(() => setLeftOpen(false)) : <PanelRail side="left" label={left.label} onOpen={() => setLeftOpen(true)} />}
        <main className={frozen ? 'canvas frozen' : 'canvas'}>{canvas}</main>
        {rightOpen ? (
          <SidePanel side="right" width={panelWidth}>
            <ResizeGrip width={panelWidth} onResize={setPanelWidth} />
            {right.content(() => setRightOpen(false))}
          </SidePanel>
        ) : (
          <PanelRail side="right" label={right.label} onOpen={() => setRightOpen(true)} />
        )}
      </div>
    </div>
  );
}
