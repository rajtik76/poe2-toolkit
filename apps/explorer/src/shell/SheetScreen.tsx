import type { ReactNode } from 'react';
import { ShowButton, SidePanel } from '../ui/Panel';
import type { Side } from '../ui/Panel';
import { clampWidth, DETAIL_WIDTH, LIST_WIDTH } from '../ui/panelWidth';
import type { WidthRange } from '../ui/panelWidth';
import { useStored } from '../ui/useStored';
import { EXILE_USES } from './exile';
import { ExileStrip } from './ExileLinks';
import { SheetBar } from './SheetBar';
import type { SheetKey } from './sheets';

/** A side panel: what it is, for its buttons, and its content, which gets the callback that hides it. */
export interface SheetPanel {
  label: string;
  content: (hide: () => void) => ReactNode;
}

/** A side panel's place on every sheet: whether it is open and how wide, as the browser remembers them. */
function usePanel(key: string, side: Side, range: WidthRange, { label, content }: SheetPanel) {
  const [open, setOpen] = useStored<boolean>(`${key}-open`, true);
  const [kept, setWidth] = useStored(`${key}-width`, range.initial);

  return {
    panel: open && (
      <SidePanel side={side} label={label} width={clampWidth(kept, range)} range={range} onResize={setWidth}>
        {content(() => setOpen(false))}
      </SidePanel>
    ),
    show: !open && <ShowButton side={side} label={label} onClick={() => setOpen(true)} />,
  };
}

/**
 * Every sheet's layout: its bar on top, then list | drawing | detail, and under the drawing where exile2exile uses it.
 * Both side panels hide and resize. A frozen canvas ignores the pointer, for a sheet whose drawing is a picture to look
 * at, not to pan or click.
 */
export function SheetScreen({
  sheet,
  stats,
  controls,
  left,
  canvas,
  right,
  frozen = false,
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
}) {
  const list = usePanel('list', 'left', LIST_WIDTH, left);
  const detail = usePanel('detail', 'right', DETAIL_WIDTH, right);

  return (
    <div className="sheet-screen">
      <SheetBar sheet={sheet} stats={stats} before={list.show} after={detail.show}>
        {controls}
      </SheetBar>
      <div className="workspace">
        {list.panel}
        <div className="drawing">
          <main className={frozen ? 'canvas frozen' : 'canvas'}>{canvas}</main>
          {sheet !== 'search' && <ExileStrip use={EXILE_USES[sheet]} />}
        </div>
        {detail.panel}
      </div>
    </div>
  );
}
