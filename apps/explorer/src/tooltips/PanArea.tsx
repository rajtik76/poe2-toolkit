import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';

export interface Offset {
  x: number;
  y: number;
}

/** How far the pointer moves before a press becomes a drag: less is a click, for a keyword or the pin. */
const DRAG_THRESHOLD = 4;

/** How much of the tooltip stays in the stage, however far it is dragged. */
const KEEP_VISIBLE = 48;

/** A wheel's line, in pixels, for a wheel that counts in lines. */
const WHEEL_LINE = 16;

const CENTRE: Offset = { x: 0, y: 0 };

/**
 * The offset asked for, held so that the frame keeps `KEEP_VISIBLE` pixels inside the stage. `frame` is where the
 * frame is now, at `current`; the limits are worked out from where it sits with no offset.
 */
export function clampOffset(wanted: Offset, frame: DOMRect, stage: DOMRect, current: Offset): Offset {
  const left = frame.left - current.x;
  const top = frame.top - current.y;
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

  return {
    x: clamp(wanted.x, stage.left + KEEP_VISIBLE - (left + frame.width), stage.right - KEEP_VISIBLE - left),
    y: clamp(wanted.y, stage.top + KEEP_VISIBLE - (top + frame.height), stage.bottom - KEEP_VISIBLE - top),
  };
}

/**
 * The stage a tooltip is moved around in: dragged with the pointer, or with the wheel, never zoomed, since the text is
 * drawn at the game's size. A press that moves less than `DRAG_THRESHOLD` stays a click; a double click on the empty
 * stage centres the tooltip again. Mount it with the pick as its key, so another tooltip starts centred.
 */
export function PanArea({ children }: { children: ReactNode }) {
  const areaRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(CENTRE);
  const [dragging, setDragging] = useState(false);
  const offsetRef = useRef(CENTRE);
  // Stops following the press in progress, if there is one.
  const release = useRef<(() => void) | null>(null);
  // A drag ends in a click on whatever it let go over: that click is swallowed.
  const swallowClick = useRef(false);

  // Reads only refs: the same function every render, for the wheel listener too.
  const panTo = useCallback((wanted: Offset) => {
    const next = clampOffset(wanted, frameRef.current!.getBoundingClientRect(), areaRef.current!.getBoundingClientRect(), offsetRef.current);

    offsetRef.current = next;
    setOffset(next);
  }, []);

  // React's wheel listener is passive, and a pan has to keep the page from scrolling: the listener goes on by hand.
  useEffect(() => {
    const area = areaRef.current!;
    const onWheel = (event: WheelEvent) => {
      // Ctrl with the wheel (and a trackpad's pinch) is the browser's zoom: left to it.
      if (event.ctrlKey) {
        return;
      }

      event.preventDefault();
      const scale = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE : 1;

      panTo({ x: offsetRef.current.x - event.deltaX * scale, y: offsetRef.current.y - event.deltaY * scale });
    };

    area.addEventListener('wheel', onWheel, { passive: false });

    return () => area.removeEventListener('wheel', onWheel);
  }, [panTo]);

  useEffect(() => () => release.current?.(), []);

  // A press is followed on the window, not by capturing the pointer: the word under the pointer keeps its hover (and its
  // open popup) while the tooltip moves along with it, and a drag goes on past the stage's edge.
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    swallowClick.current = false;

    if (event.button !== 0) {
      return;
    }

    release.current?.();
    const press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: offsetRef.current, moved: false };
    const move = (moved: PointerEvent) => {
      if (moved.pointerId !== press.pointer) {
        return;
      }

      const dx = moved.clientX - press.x;
      const dy = moved.clientY - press.y;

      if (!press.moved) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) {
          return;
        }

        press.moved = true;
        setDragging(true);
      }

      panTo({ x: press.from.x + dx, y: press.from.y + dy });
    };
    const end = (ended: PointerEvent) => {
      if (ended.pointerId !== press.pointer) {
        return;
      }

      swallowClick.current = press.moved;
      setDragging(false);
      release.current!();
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    release.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      release.current = null;
    };
  };
  const onClickCapture = (event: MouseEvent) => {
    if (swallowClick.current) {
      swallowClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };
  const onDoubleClick = (event: MouseEvent) => {
    if (event.target === event.currentTarget) {
      panTo(CENTRE);
    }
  };

  return (
    <div
      ref={areaRef}
      className={dragging ? 'tooltip-pan dragging' : 'tooltip-pan'}
      onPointerDown={onPointerDown}
      onClickCapture={onClickCapture}
      onDoubleClick={onDoubleClick}
    >
      <div ref={frameRef} className="tooltip-frame" style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}>
        {children}
      </div>
    </div>
  );
}
