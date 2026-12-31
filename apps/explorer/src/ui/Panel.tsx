import { Button } from '@headlessui/react';
import { useRef } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEventHandler, PointerEvent, ReactNode } from 'react';
import { IconButton } from './IconButton';
import { PanelIcon } from './icons';
import { clampWidth, WIDTH_STEP } from './panelWidth';
import type { WidthRange } from './panelWidth';

export type Side = 'left' | 'right';

/** Which way a panel's free edge goes to widen it: a left panel's to the right, a right panel's to the left. */
const WIDENS: Record<Side, 1 | -1> = { left: 1, right: -1 };

const KEY_DELTAS: Record<string, number> = { ArrowLeft: -WIDTH_STEP, ArrowRight: WIDTH_STEP };

/** The button that hides a panel. */
export function HideButton({ side, label, onClick }: { side: Side; label: string; onClick: () => void }) {
  return (
    <IconButton label={`Hide the ${label}`} onClick={onClick}>
      <PanelIcon side={side} />
    </IconButton>
  );
}

/** The button that brings a hidden panel back, in the sheet's bar. */
export function ShowButton({ side, label, onClick }: { side: Side; label: string; onClick: () => void }) {
  return (
    <Button className="ui-button" onClick={onClick}>
      <PanelIcon side={side} />
      Show {label}
    </Button>
  );
}

interface Resizable {
  side: Side;
  /** What the panel is, for the grip's name. */
  label: string;
  width: number;
  range: WidthRange;
  /** Called as the grip is taken: how wide the panel is drawn, which a tight window makes narrower than `width`, and the most the room lets it be. */
  onGrab: () => { width: number; most: number };
  onResize: (width: number) => void;
}

/** The grip on a panel's free edge: drag it, or use the arrow keys, to set the width. */
function ResizeGrip({ side, label, range, onGrab, onResize }: Resizable) {
  const start = useRef<{ x: number; width: number; most: number } | null>(null);

  const resize = (width: number, most: number) => onResize(clampWidth(width, { ...range, max: Math.min(range.max, most) }));

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { x: event.clientX, ...onGrab() };
  };

  const move = (event: PointerEvent<HTMLButtonElement>) => {
    if (start.current !== null) {
      resize(start.current.width + WIDENS[side] * (event.clientX - start.current.x), start.current.most);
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

      const { width, most } = onGrab();

      resize(width + WIDENS[side] * delta, most);
    }
  };

  return (
    <Button
      className="ui-grip"
      aria-label={`Resize the ${label}: drag, or use the arrow keys`}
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

/** A panel beside the drawing. The width goes through a CSS variable, so a narrow screen can stack the panel and ignore it. */
export function SidePanel({ children, onClick, ...resizable }: Resizable & { children: ReactNode; onClick?: MouseEventHandler }) {
  const { side, width, range } = resizable;

  return (
    <section className={`ui-side-panel ui-side-panel-${side}`} style={{ '--panel-width': `${width}px`, '--panel-min': `${range.min}px` } as CSSProperties} onClick={onClick}>
      {children}
      <ResizeGrip {...resizable} />
    </section>
  );
}
