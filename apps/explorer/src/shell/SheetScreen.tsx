import { Button } from '@headlessui/react';
import { useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import { ShowButton, SidePanel } from '../ui/Panel';
import { clampWidth, DETAIL_WIDTH, DRAWING_MIN, LIST_WIDTH } from '../ui/panelWidth';
import type { WidthRange } from '../ui/panelWidth';
import { NARROW, useMedia } from '../ui/useMedia';
import { useStored } from '../ui/useStored';
import { EXILE_USES } from './exile';
import { ExileStrip } from './ExileLinks';
import { SheetBar } from './SheetBar';
import type { SheetKey } from './sheets';

/** The parts of a sheet, as the switch of a narrow screen names them. */
const VIEWS = [
  { key: 'list', label: 'List' },
  { key: 'drawing', label: 'View' },
  { key: 'detail', label: 'Detail' },
] as const;

type ViewKey = (typeof VIEWS)[number]['key'];

/** A side panel: what it is, for its buttons, and its content, which gets the callback that hides it. */
export interface SheetPanel {
  label: string;
  content: (hide: () => void) => ReactNode;
}

/**
 * A side panel's place on every sheet: how wide, and whether it is open, as the browser remembers them. One the sheet is
 * nothing without (`needed`) opens with every page.
 */
function usePanel(key: string, range: WidthRange, needed: boolean) {
  const [keptOpen, keepOpen] = useStored<boolean>(`${key}-open`, true);
  const [openHere, setOpenHere] = useState(true);
  const [kept, setWidth] = useStored(`${key}-width`, range.initial);
  const [open, setOpen] = needed ? [openHere, setOpenHere] : [keptOpen, keepOpen];

  return { open, setOpen, width: clampWidth(kept, range), setWidth };
}

/**
 * Every sheet's layout: its bar on top, then list | drawing | detail, and under the drawing where exile2exile uses it.
 * Both side panels hide and resize. A frozen canvas ignores the pointer, for a sheet whose drawing is a picture to look
 * at, not to pan or click.
 *
 * A narrow screen shows one part at a time, the whole height of it, with a switch at the foot: stacked, a part that
 * scrolls on its own would hold the finger and never let the page go on. The search has no switch: its hits are under
 * its box.
 */
export function SheetScreen({
  sheet,
  stats,
  controls,
  left,
  canvas,
  right,
  frozen = false,
  listFirst = false,
  picked,
}: {
  sheet: Exclude<SheetKey, 'overview'>;
  /** What the sheet holds, beside its title. */
  stats: string;
  /** The sheet's own controls, in its bar. */
  controls?: ReactNode;
  left: SheetPanel;
  canvas: ReactNode;
  right: SheetPanel;
  frozen?: boolean;
  /** On a narrow screen the sheet opens on its list, not its drawing: a database with nothing picked from it, whose search is in the list. */
  listFirst?: boolean;
  /** What is picked on the drawing, where the drawing does not say it: a narrow screen's switch does, on the way to its detail. */
  picked?: string;
}) {
  // The search sheet's panel holds its query: without it there is nothing to search with.
  const narrow = useMedia(NARROW);
  const list = usePanel('list', LIST_WIDTH, narrow || sheet === 'search');
  const detail = usePanel('detail', DETAIL_WIDTH, narrow);
  const [view, setView] = useState<ViewKey>(listFirst ? 'list' : 'drawing');
  const use = sheet === 'search' ? null : EXILE_USES[sheet];
  const workspace = useRef<HTMLDivElement>(null);

  // Both panels take the width they are drawn at, so that widening one takes room of the drawing, never of the other.
  const grab = (own: typeof list): { width: number; most: number } => {
    const drawn = (selector: string) => workspace.current!.querySelector<HTMLElement>(selector)?.offsetWidth ?? 0;
    const widths = new Map([
      [list, drawn('.ui-side-panel-left')],
      [detail, drawn('.ui-side-panel-right')],
    ]);
    const drawing = drawn('.drawing');

    // A page with no layout measures nothing: the kept widths stand.
    if (drawing === 0) {
      return { width: own.width, most: Infinity };
    }

    for (const [panel, width] of widths) {
      if (panel.open) {
        panel.setWidth(width);
      }
    }

    const width = widths.get(own)!;

    return { width, most: width + Math.max(0, drawing - DRAWING_MIN) };
  };

  // What is picked in the list shows on the drawing.
  const showPicked = (event: MouseEvent) => {
    if ((event.target as Element).closest('.node-row') !== null) {
      setView('drawing');
    }
  };

  return (
    <div className="sheet-screen">
      <SheetBar
        sheet={sheet}
        stats={stats}
        before={!list.open && <ShowButton side="left" label={left.label} onClick={() => list.setOpen(true)} />}
        after={!detail.open && <ShowButton side="right" label={right.label} onClick={() => detail.setOpen(true)} />}
      >
        {controls}
      </SheetBar>
      <div className="workspace" ref={workspace} data-view={sheet === 'search' ? 'search' : view}>
        {list.open && (
          <SidePanel side="left" label={left.label} width={list.width} range={LIST_WIDTH} onGrab={() => grab(list)} onResize={list.setWidth} onClick={showPicked}>
            {left.content(() => list.setOpen(false))}
          </SidePanel>
        )}
        <div className="drawing">
          <main className={frozen ? 'canvas frozen' : 'canvas'}>{canvas}</main>
          {use !== null && <ExileStrip use={use} />}
        </div>
        {detail.open && (
          <SidePanel side="right" label={right.label} width={detail.width} range={DETAIL_WIDTH} onGrab={() => grab(detail)} onResize={detail.setWidth}>
            {right.content(() => detail.setOpen(false))}
          </SidePanel>
        )}
      </div>
      {narrow && sheet !== 'search' && (
        <div className="view-switch" role="group" aria-label="Part of the sheet">
          {VIEWS.map(({ key, label }) => (
            <Button key={key} aria-pressed={key === view} onClick={() => setView(key)}>
              {label}
              {key === 'detail' && picked !== undefined && <span>{picked}</span>}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
