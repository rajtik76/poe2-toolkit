import { Button } from '@headlessui/react';
import { useRef } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { IconButton } from './IconButton';
import { clampWidth, PANEL_WIDTH } from './panelWidth';

type Side = 'left' | 'right';

/** Arrow keys move the left edge of a right-hand panel: left widens it. */
const KEY_DELTAS: Record<string, number> = { ArrowLeft: PANEL_WIDTH.step, ArrowRight: -PANEL_WIDTH.step };

function Chevron({ pointsTo }: { pointsTo: Side }) {
  return (
    <svg className="ui-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d={pointsTo === 'left' ? 'M8 2 L4 6 L8 10' : 'M4 2 L8 6 L4 10'} fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** The button that hides a panel, pointing toward the edge it folds into. */
export function HideButton({ side, label, onClick }: { side: Side; label: string; onClick: () => void }) {
  return (
    <IconButton label={`Hide the ${label}`} onClick={onClick}>
      <Chevron pointsTo={side} />
    </IconButton>
  );
}

/** What is left of a hidden panel: a narrow strip that opens it again. */
export function PanelRail({ side, label, onOpen }: { side: Side; label: string; onOpen: () => void }) {
  return (
    <Button className={`ui-rail ui-rail-${side}`} aria-label={`Show the ${label}`} onClick={onOpen}>
      <Chevron pointsTo={side === 'left' ? 'right' : 'left'} />
      <span>{label}</span>
    </Button>
  );
}

/** A grip on the left edge of a right-hand panel: drag it, or use the arrow keys, to set the width. */
export function ResizeGrip({ width, onResize }: { width: number; onResize: (width: number) => void }) {
  const start = useRef<{ x: number; width: number } | null>(null);

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, width };
  };

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (start.current !== null) {
      onResize(clampWidth(start.current.width + start.current.x - event.clientX));
    }
  };

  // Any end of the drag, a cancelled one too, or moving over the grip later would still resize.
  const stop = () => {
    start.current = null;
  };

  const key = (event: KeyboardEvent<HTMLButtonElement>) => {
    const delta = KEY_DELTAS[event.key];

    if (delta !== undefined) {
      event.preventDefault();
      onResize(clampWidth(width + delta));
    }
  };

  return (
    <Button
      className="ui-grip"
      aria-label="Resize the detail panel: drag, or use the arrow keys"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onKeyDown={key}
    >
      <span />
    </Button>
  );
}

/** The width goes through a CSS variable, so a narrow screen can stack the panel and ignore it. */
export function SidePanel({ side, width, children }: { side: Side; width: number; children: ReactNode }) {
  return (
    <section className={`ui-side-panel ui-side-panel-${side}`} style={{ '--panel-width': `${width}px` } as CSSProperties}>
      {children}
    </section>
  );
}
